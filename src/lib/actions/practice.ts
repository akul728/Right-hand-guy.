"use server";

import { revalidatePath } from "next/cache";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import {
  bookmarks,
  mistakes,
  mockTestAttempts,
  practiceSessionQuestions,
  practiceSessions,
  questionAttempts,
  questionReports,
  questions,
  studySessions,
} from "@/lib/db/schema";
import { gradeAnswer, pickQuestionsForSession, type SessionPickConfig } from "@/lib/questions/service";
import { fail, ok, withUser, type ActionResult } from "./utils";
import { recordHabitFromActivity } from "./habits-internal";
import { scheduleMistakeReview } from "@/lib/srs";

const sessionConfigSchema = z.object({
  mode: z.enum(["practice", "timed", "test", "quiz", "mistake", "mock", "pyq"]).default("practice"),
  title: z.string().trim().max(120).optional(),
  exam: z.string().optional(),
  subject: z.string().optional(),
  chapter: z.string().optional(),
  topic: z.string().optional(),
  difficulty: z.string().optional(),
  questionType: z.string().optional(),
  year: z.coerce.number().optional().nullable(),
  count: z.coerce.number().int().min(1).max(120).default(10),
  minutes: z.coerce.number().int().min(1).max(400).optional().nullable(),
  strategy: z.enum(["random", "mistakes", "bookmarks", "unattempted", "weak"]).optional(),
  mockTestId: z.string().uuid().optional().nullable(),
  questionIds: z.array(z.string().uuid()).optional(),
});

export type StartSessionInput = z.input<typeof sessionConfigSchema>;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Creates a session and freezes its question list so a refresh can't reshuffle it. */
export async function startPracticeSession(input: StartSessionInput): Promise<ActionResult<{ sessionId: string }>> {
  return withUser(async (userId) => {
    const parsed = sessionConfigSchema.safeParse(input);
    if (!parsed.success) return fail("Those session settings look invalid.");
    const config = parsed.data;
    const db = await getDb();

    const pickConfig: SessionPickConfig = {
      exam: config.exam,
      subject: config.subject,
      chapter: config.chapter,
      topic: config.topic,
      difficulty: config.difficulty,
      questionType: config.questionType,
      year: config.year ?? undefined,
      count: config.count,
      strategy: config.strategy ?? (config.mode === "mistake" ? "mistakes" : "random"),
    };

    const questionIds = config.questionIds?.length
      ? config.questionIds
      : await pickQuestionsForSession(userId, pickConfig);

    if (questionIds.length === 0) {
      return fail(
        config.mode === "mistake"
          ? "Your mistake book is empty for these filters — nothing to practise yet."
          : "No questions match these filters. Try widening the subject, chapter or difficulty.",
      );
    }

    const [session] = await db
      .insert(practiceSessions)
      .values({
        userId,
        mode: config.mode,
        title: config.title ?? defaultTitle(config.mode),
        config: { ...config, resolvedCount: questionIds.length },
        exam: config.exam ?? null,
        subjectId: config.subject && UUID_RE.test(config.subject) ? config.subject : null,
        chapterId: config.chapter && UUID_RE.test(config.chapter) ? config.chapter : null,
        topicId: config.topic && UUID_RE.test(config.topic) ? config.topic : null,
        difficulty: config.difficulty && config.difficulty !== "all" ? config.difficulty : null,
        questionCount: questionIds.length,
        timeLimitSeconds: config.minutes ? config.minutes * 60 : null,
        status: "in_progress",
      })
      .returning({ id: practiceSessions.id });

    // Store the subject when the whole set belongs to one subject (nice for analytics).
    const subjectRows = await db
      .selectDistinct({ subjectId: questions.subjectId })
      .from(questions)
      .where(inArray(questions.id, questionIds));
    if (subjectRows.length === 1) {
      await db
        .update(practiceSessions)
        .set({ subjectId: subjectRows[0].subjectId })
        .where(eq(practiceSessions.id, session.id));
    }

    await db.insert(practiceSessionQuestions).values(
      questionIds.map((questionId, index) => ({
        sessionId: session.id,
        questionId,
        position: index,
      })),
    );

    if (config.mockTestId) {
      await db.insert(mockTestAttempts).values({
        userId,
        mockTestId: config.mockTestId,
        sessionId: session.id,
        status: "in_progress",
      });
    }

    return ok({ sessionId: session.id });
  });
}

function defaultTitle(mode: string) {
  switch (mode) {
    case "mistake":
      return "Mistake practice";
    case "quiz":
      return "Quick quiz";
    case "mock":
      return "Mock test";
    case "timed":
      return "Timed practice";
    case "test":
      return "Test-mode practice";
    default:
      return "Practice session";
  }
}

const answerSchema = z.object({
  sessionId: z.string().uuid(),
  questionId: z.string().uuid(),
  answer: z.string().max(200).nullable(),
  timeTakenSeconds: z.coerce.number().int().min(0).max(7200).default(0),
  markedForReview: z.boolean().optional(),
  confidence: z.enum(["sure", "unsure", "guess"]).optional().nullable(),
  /** practice/timed grade immediately; test/mock defer until submission. */
  immediateFeedback: z.boolean().default(true),
});

export type SubmitAnswerInput = z.input<typeof answerSchema>;

export type AnswerFeedback = {
  isCorrect: boolean | null;
  correctAnswer?: string;
  solution?: string | null;
  concepts?: string[];
  attemptId?: string;
};

export async function submitAnswer(input: SubmitAnswerInput): Promise<ActionResult<AnswerFeedback>> {
  return withUser<AnswerFeedback>(async (userId) => {
    const parsed = answerSchema.safeParse(input);
    if (!parsed.success) return fail("Could not save that answer.");
    const data = parsed.data;
    const db = await getDb();

    const [session] = await db
      .select()
      .from(practiceSessions)
      .where(and(eq(practiceSessions.id, data.sessionId), eq(practiceSessions.userId, userId)))
      .limit(1);
    if (!session) return fail("Session not found.");
    if (session.status === "completed") return fail("This session has already been submitted.");

    const [question] = await db.select().from(questions).where(eq(questions.id, data.questionId)).limit(1);
    if (!question) return fail("Question not found.");

    const answered = Boolean(data.answer && data.answer.trim());
    const grade = answered ? gradeAnswer(question, data.answer!) : { isCorrect: false, normalisedAnswer: "" };

    await db
      .update(practiceSessionQuestions)
      .set({
        selectedAnswer: answered ? grade.normalisedAnswer : null,
        isCorrect: answered && data.immediateFeedback ? grade.isCorrect : answered ? grade.isCorrect : null,
        timeTakenSeconds: data.timeTakenSeconds,
        markedForReview: data.markedForReview ?? false,
        status: answered ? "answered" : "skipped",
        answeredAt: new Date(),
      })
      .where(
        and(
          eq(practiceSessionQuestions.sessionId, data.sessionId),
          eq(practiceSessionQuestions.questionId, data.questionId),
        ),
      );

    if (!data.immediateFeedback) {
      // Test mode: answer is saved, but no feedback is revealed yet.
      return ok({ isCorrect: null });
    }

    if (!answered) return ok({ isCorrect: null });

    const [attempt] = await db
      .insert(questionAttempts)
      .values({
        userId,
        questionId: data.questionId,
        sessionId: data.sessionId,
        selectedAnswer: grade.normalisedAnswer,
        isCorrect: grade.isCorrect,
        timeTakenSeconds: data.timeTakenSeconds,
        confidence: data.confidence ?? null,
        mode: session.mode,
      })
      .returning({ id: questionAttempts.id });

    await recordHabitFromActivity(userId, "questions");
    if (!grade.isCorrect) await upsertMistake(userId, data.questionId, null);
    else await resolveMistakeIfPresent(userId, data.questionId);

    return ok({
      isCorrect: grade.isCorrect,
      correctAnswer: question.correctAnswer,
      solution: question.solution,
      concepts: question.concepts,
      attemptId: attempt.id,
    });
  });
}

/** Standalone attempt from the single-question page (no session). */
export async function attemptQuestion(input: {
  questionId: string;
  answer: string;
  timeTakenSeconds?: number;
  confidence?: "sure" | "unsure" | "guess" | null;
}): Promise<ActionResult<AnswerFeedback>> {
  return withUser(async (userId) => {
    const db = await getDb();
    const [question] = await db.select().from(questions).where(eq(questions.id, input.questionId)).limit(1);
    if (!question) return fail("Question not found.");

    const grade = gradeAnswer(question, input.answer);
    const [attempt] = await db
      .insert(questionAttempts)
      .values({
        userId,
        questionId: input.questionId,
        selectedAnswer: grade.normalisedAnswer,
        isCorrect: grade.isCorrect,
        timeTakenSeconds: Math.min(7200, Math.max(0, Math.round(input.timeTakenSeconds ?? 0))),
        confidence: input.confidence ?? null,
        mode: "practice",
      })
      .returning({ id: questionAttempts.id });

    await recordHabitFromActivity(userId, "questions");
    if (!grade.isCorrect) await upsertMistake(userId, input.questionId, null);
    else await resolveMistakeIfPresent(userId, input.questionId);

    revalidatePath("/dashboard");
    return ok({
      isCorrect: grade.isCorrect,
      correctAnswer: question.correctAnswer,
      solution: question.solution,
      concepts: question.concepts,
      attemptId: attempt.id,
    });
  });
}

async function upsertMistake(userId: string, questionId: string, mistakeType: string | null) {
  const db = await getDb();
  const existing = await db
    .select()
    .from(mistakes)
    .where(and(eq(mistakes.userId, userId), eq(mistakes.questionId, questionId)))
    .limit(1);

  if (existing.length === 0) {
    await db.insert(mistakes).values({
      userId,
      questionId,
      mistakeType: mistakeType ?? "other",
      timesIncorrect: 1,
      lastAttemptedAt: new Date(),
      nextReviewAt: scheduleMistakeReview(1),
      status: "active",
    });
    return;
  }

  await db
    .update(mistakes)
    .set({
      timesIncorrect: existing[0].timesIncorrect + 1,
      mistakeType: mistakeType ?? existing[0].mistakeType,
      lastAttemptedAt: new Date(),
      status: "active",
      nextReviewAt: scheduleMistakeReview(existing[0].timesIncorrect + 1),
    })
    .where(eq(mistakes.id, existing[0].id));
}

async function resolveMistakeIfPresent(userId: string, questionId: string) {
  const db = await getDb();
  await db
    .update(mistakes)
    .set({ status: "revised", revisedAt: new Date() })
    .where(and(eq(mistakes.userId, userId), eq(mistakes.questionId, questionId), eq(mistakes.status, "active")));
}

export async function setMistakeReason(
  questionId: string,
  mistakeType: string,
  attemptId?: string,
): Promise<ActionResult<undefined>> {
  return withUser(async (userId) => {
    const db = await getDb();
    if (attemptId) {
      await db
        .update(questionAttempts)
        .set({ mistakeType })
        .where(and(eq(questionAttempts.id, attemptId), eq(questionAttempts.userId, userId)));
    } else {
      const [latest] = await db
        .select({ id: questionAttempts.id })
        .from(questionAttempts)
        .where(and(eq(questionAttempts.userId, userId), eq(questionAttempts.questionId, questionId)))
        .orderBy(sql`${questionAttempts.attemptedAt} desc`)
        .limit(1);
      if (latest)
        await db.update(questionAttempts).set({ mistakeType }).where(eq(questionAttempts.id, latest.id));
    }

    await db
      .update(mistakes)
      .set({ mistakeType })
      .where(and(eq(mistakes.userId, userId), eq(mistakes.questionId, questionId)));

    return ok(undefined, "Saved");
  });
}

/** Finalises a session: grades deferred answers, writes attempts and stats. */
export async function finishSession(sessionId: string): Promise<ActionResult<{ sessionId: string }>> {
  return withUser(async (userId) => {
    const db = await getDb();
    const [session] = await db
      .select()
      .from(practiceSessions)
      .where(and(eq(practiceSessions.id, sessionId), eq(practiceSessions.userId, userId)))
      .limit(1);
    if (!session) return fail("Session not found.");
    if (session.status === "completed") return ok({ sessionId });

    const rows = await db
      .select({
        sq: practiceSessionQuestions,
        question: questions,
      })
      .from(practiceSessionQuestions)
      .innerJoin(questions, eq(questions.id, practiceSessionQuestions.questionId))
      .where(eq(practiceSessionQuestions.sessionId, sessionId))
      .orderBy(asc(practiceSessionQuestions.position));

    const deferred = session.mode === "test" || session.mode === "mock";
    const existingAttempts = await db
      .select({ questionId: questionAttempts.questionId })
      .from(questionAttempts)
      .where(and(eq(questionAttempts.userId, userId), eq(questionAttempts.sessionId, sessionId)));
    const alreadyAttempted = new Set(existingAttempts.map((a) => a.questionId));

    let correct = 0;
    let incorrect = 0;
    let skipped = 0;
    let score = 0;
    let maxScore = 0;
    let totalTime = 0;

    for (const row of rows) {
      const { sq, question } = row;
      maxScore += question.marksCorrect;
      totalTime += sq.timeTakenSeconds;

      if (!sq.selectedAnswer) {
        skipped += 1;
        continue;
      }
      const grade = gradeAnswer(question, sq.selectedAnswer);
      if (grade.isCorrect) {
        correct += 1;
        score += question.marksCorrect;
      } else {
        incorrect += 1;
        score += question.marksIncorrect;
      }

      if (sq.isCorrect !== grade.isCorrect) {
        await db
          .update(practiceSessionQuestions)
          .set({ isCorrect: grade.isCorrect })
          .where(eq(practiceSessionQuestions.id, sq.id));
      }

      if (deferred && !alreadyAttempted.has(question.id)) {
        await db.insert(questionAttempts).values({
          userId,
          questionId: question.id,
          sessionId,
          selectedAnswer: sq.selectedAnswer,
          isCorrect: grade.isCorrect,
          timeTakenSeconds: sq.timeTakenSeconds,
          mode: session.mode,
        });
        if (!grade.isCorrect) await upsertMistake(userId, question.id, null);
        else await resolveMistakeIfPresent(userId, question.id);
      }
    }

    const attemptedCount = correct + incorrect;
    const accuracy = attemptedCount > 0 ? (correct / attemptedCount) * 100 : 0;
    const durationSeconds =
      totalTime > 0 ? totalTime : Math.round((Date.now() - new Date(session.startedAt).getTime()) / 1000);

    await db
      .update(practiceSessions)
      .set({
        status: "completed",
        completedAt: new Date(),
        correct,
        incorrect,
        skipped,
        score,
        maxScore,
        accuracy,
        durationSeconds,
      })
      .where(eq(practiceSessions.id, sessionId));

    // Study time from a session counts towards analytics.
    if (durationSeconds > 60) {
      await db.insert(studySessions).values({
        userId,
        type: session.mode === "mock" ? "mock" : "practice",
        subjectId: session.subjectId,
        topic: session.title,
        minutes: Math.round(durationSeconds / 60),
        startedAt: session.startedAt,
        endedAt: new Date(),
      });
    }

    await db
      .update(mockTestAttempts)
      .set({
        status: "completed",
        score,
        maxScore,
        accuracy,
        correct,
        incorrect,
        skipped,
        timeTakenSeconds: durationSeconds,
        submittedAt: new Date(),
      })
      .where(and(eq(mockTestAttempts.sessionId, sessionId), eq(mockTestAttempts.userId, userId)));

    await recordHabitFromActivity(userId, "questions");
    if (session.mode === "mock" || session.mode === "test") await recordHabitFromActivity(userId, "mock");
    if (session.mode === "mistake") await recordHabitFromActivity(userId, "revision");

    revalidatePath("/dashboard");
    revalidatePath("/analytics");
    revalidatePath("/practice/sessions");
    return ok({ sessionId });
  });
}

export async function abandonSession(sessionId: string): Promise<ActionResult<undefined>> {
  return withUser(async (userId) => {
    const db = await getDb();
    await db
      .update(practiceSessions)
      .set({ status: "abandoned", completedAt: new Date() })
      .where(and(eq(practiceSessions.id, sessionId), eq(practiceSessions.userId, userId)));
    revalidatePath("/practice/sessions");
    return ok(undefined, "Session discarded");
  });
}

export async function toggleBookmark(
  itemType: "question" | "note" | "flashcard" | "formula" | "concept",
  itemId: string,
  label?: string,
): Promise<ActionResult<{ bookmarked: boolean }>> {
  return withUser<{ bookmarked: boolean }>(async (userId) => {
    const db = await getDb();
    const existing = await db
      .select({ id: bookmarks.id })
      .from(bookmarks)
      .where(and(eq(bookmarks.userId, userId), eq(bookmarks.itemType, itemType), eq(bookmarks.itemId, itemId)))
      .limit(1);

    if (existing.length > 0) {
      await db.delete(bookmarks).where(eq(bookmarks.id, existing[0].id));
      revalidatePath("/practice/bookmarks");
      return ok({ bookmarked: false }, "Removed from saved");
    }

    await db.insert(bookmarks).values({ userId, itemType, itemId, label: label ?? null });
    revalidatePath("/practice/bookmarks");
    return ok({ bookmarked: true }, "Saved");
  });
}

export async function reportQuestion(
  questionId: string,
  reason: string,
  details?: string,
): Promise<ActionResult<undefined>> {
  return withUser(async (userId) => {
    if (!reason.trim()) return fail("Pick what's wrong with the question.");
    const db = await getDb();
    await db.insert(questionReports).values({
      userId,
      questionId,
      reason: reason.trim().slice(0, 120),
      details: details?.trim().slice(0, 1000) ?? null,
    });
    return ok(undefined, "Thanks — the question has been flagged for review.");
  });
}

export async function updateMistakeStatus(
  mistakeId: string,
  status: "active" | "revised" | "removed",
): Promise<ActionResult<undefined>> {
  return withUser(async (userId) => {
    const db = await getDb();
    if (status === "removed") {
      await db.delete(mistakes).where(and(eq(mistakes.id, mistakeId), eq(mistakes.userId, userId)));
    } else {
      await db
        .update(mistakes)
        .set({ status, revisedAt: status === "revised" ? new Date() : null })
        .where(and(eq(mistakes.id, mistakeId), eq(mistakes.userId, userId)));
      if (status === "revised") await recordHabitFromActivity(userId, "revision");
    }
    revalidatePath("/practice/mistakes");
    revalidatePath("/dashboard");
    return ok(undefined, status === "removed" ? "Removed from mistake book" : "Marked as revised");
  });
}

export async function updateMistakeNote(mistakeId: string, note: string): Promise<ActionResult<undefined>> {
  return withUser(async (userId) => {
    const db = await getDb();
    await db
      .update(mistakes)
      .set({ note: note.trim().slice(0, 800) })
      .where(and(eq(mistakes.id, mistakeId), eq(mistakes.userId, userId)));
    revalidatePath("/practice/mistakes");
    return ok(undefined, "Note saved");
  });
}
