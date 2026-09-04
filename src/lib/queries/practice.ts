import "server-only";
import { and, count, desc, eq, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import {
  bookmarks,
  chapters,
  formulas,
  mistakes,
  practiceSessionQuestions,
  practiceSessions,
  questionAttempts,
  questions,
  subjects,
  topics,
} from "@/lib/db/schema";
import { getBankStats, getTaxonomy, getAvailableYears } from "@/lib/questions/service";
import type { FilterTaxonomy } from "@/components/practice/question-filters";

export async function getFilterTaxonomy(): Promise<FilterTaxonomy> {
  const [taxonomy, years] = await Promise.all([getTaxonomy(), getAvailableYears()]);
  return {
    subjects: taxonomy.subjects.map((s) => ({ id: s.id, name: s.name, code: s.code })),
    chapters: taxonomy.chapters.map((c) => ({ id: c.id, name: c.name, subjectId: c.subjectId })),
    years,
  };
}

export async function getPracticeHome(userId: string) {
  const db = await getDb();

  const [inProgress] = await db
    .select({
      id: practiceSessions.id,
      title: practiceSessions.title,
      mode: practiceSessions.mode,
      questionCount: practiceSessions.questionCount,
      startedAt: practiceSessions.startedAt,
    })
    .from(practiceSessions)
    .where(and(eq(practiceSessions.userId, userId), eq(practiceSessions.status, "in_progress")))
    .orderBy(desc(practiceSessions.startedAt))
    .limit(1);

  const recent = await db
    .select({
      id: practiceSessions.id,
      title: practiceSessions.title,
      mode: practiceSessions.mode,
      correct: practiceSessions.correct,
      incorrect: practiceSessions.incorrect,
      skipped: practiceSessions.skipped,
      accuracy: practiceSessions.accuracy,
      questionCount: practiceSessions.questionCount,
      completedAt: practiceSessions.completedAt,
      durationSeconds: practiceSessions.durationSeconds,
    })
    .from(practiceSessions)
    .where(and(eq(practiceSessions.userId, userId), eq(practiceSessions.status, "completed")))
    .orderBy(desc(practiceSessions.completedAt))
    .limit(5);

  const [[mistakeCount], [bookmarkCount], [attemptCount], bank] = await Promise.all([
    db
      .select({ value: count() })
      .from(mistakes)
      .where(and(eq(mistakes.userId, userId), eq(mistakes.status, "active"))),
    db
      .select({ value: count() })
      .from(bookmarks)
      .where(and(eq(bookmarks.userId, userId), eq(bookmarks.itemType, "question"))),
    db.select({ value: count() }).from(questionAttempts).where(eq(questionAttempts.userId, userId)),
    getBankStats(),
  ]);

  const dueMistakes = await db
    .select({ value: count() })
    .from(mistakes)
    .where(
      and(
        eq(mistakes.userId, userId),
        eq(mistakes.status, "active"),
        sql`(${mistakes.nextReviewAt} is null or ${mistakes.nextReviewAt} <= now())`,
      ),
    );

  return {
    inProgress: inProgress ?? null,
    recent,
    mistakeCount: mistakeCount?.value ?? 0,
    dueMistakeCount: dueMistakes[0]?.value ?? 0,
    bookmarkCount: bookmarkCount?.value ?? 0,
    attemptCount: attemptCount?.value ?? 0,
    bank,
  };
}

export type SessionDetail = NonNullable<Awaited<ReturnType<typeof getSessionWithQuestions>>>;

export async function getSessionWithQuestions(userId: string, sessionId: string) {
  const db = await getDb();
  const [session] = await db
    .select()
    .from(practiceSessions)
    .where(and(eq(practiceSessions.id, sessionId), eq(practiceSessions.userId, userId)))
    .limit(1);
  if (!session) return null;

  const rows = await db
    .select({
      sq: practiceSessionQuestions,
      question: questions,
      subjectName: subjects.name,
      subjectCode: subjects.code,
      chapterName: chapters.name,
      topicName: topics.name,
      bookmarkId: bookmarks.id,
    })
    .from(practiceSessionQuestions)
    .innerJoin(questions, eq(questions.id, practiceSessionQuestions.questionId))
    .innerJoin(subjects, eq(subjects.id, questions.subjectId))
    .leftJoin(chapters, eq(chapters.id, questions.chapterId))
    .leftJoin(topics, eq(topics.id, questions.topicId))
    .leftJoin(
      bookmarks,
      and(
        eq(bookmarks.itemId, questions.id),
        eq(bookmarks.userId, userId),
        eq(bookmarks.itemType, "question"),
      ),
    )
    .where(eq(practiceSessionQuestions.sessionId, sessionId))
    .orderBy(practiceSessionQuestions.position);

  return { session, rows };
}

export type MistakeEntry = {
  id: string;
  questionId: string;
  mistakeType: string;
  note: string | null;
  timesIncorrect: number;
  status: string;
  lastAttemptedAt: Date;
  nextReviewAt: Date | null;
  questionText: string;
  options: { key: string; text: string }[];
  correctAnswer: string;
  solution: string | null;
  difficulty: string;
  subjectName: string;
  subjectCode: string;
  chapterName: string | null;
};

export async function getMistakeBook(
  userId: string,
  filters: { status?: string; subject?: string; type?: string } = {},
): Promise<MistakeEntry[]> {
  const db = await getDb();
  const conditions = [eq(mistakes.userId, userId)];
  if (filters.status && filters.status !== "all") conditions.push(eq(mistakes.status, filters.status));
  else conditions.push(eq(mistakes.status, "active"));
  if (filters.type && filters.type !== "all") conditions.push(eq(mistakes.mistakeType, filters.type));
  if (filters.subject && filters.subject !== "all") conditions.push(eq(subjects.code, filters.subject));

  const rows = await db
    .select({
      id: mistakes.id,
      questionId: mistakes.questionId,
      mistakeType: mistakes.mistakeType,
      note: mistakes.note,
      timesIncorrect: mistakes.timesIncorrect,
      status: mistakes.status,
      lastAttemptedAt: mistakes.lastAttemptedAt,
      nextReviewAt: mistakes.nextReviewAt,
      questionText: questions.questionText,
      options: questions.options,
      correctAnswer: questions.correctAnswer,
      solution: questions.solution,
      difficulty: questions.difficulty,
      subjectName: subjects.name,
      subjectCode: subjects.code,
      chapterName: chapters.name,
    })
    .from(mistakes)
    .innerJoin(questions, eq(questions.id, mistakes.questionId))
    .innerJoin(subjects, eq(subjects.id, questions.subjectId))
    .leftJoin(chapters, eq(chapters.id, questions.chapterId))
    .where(and(...conditions))
    .orderBy(desc(mistakes.timesIncorrect), desc(mistakes.lastAttemptedAt))
    .limit(200);

  return rows.map((row) => ({
    ...row,
    options: (row.options ?? []) as { key: string; text: string }[],
  }));
}

export async function getBookmarkedQuestions(userId: string) {
  const db = await getDb();
  return db
    .select({
      bookmarkId: bookmarks.id,
      createdAt: bookmarks.createdAt,
      id: questions.id,
      questionText: questions.questionText,
      difficulty: questions.difficulty,
      year: questions.year,
      sourceType: questions.sourceType,
      subjectName: subjects.name,
      subjectCode: subjects.code,
      chapterName: chapters.name,
    })
    .from(bookmarks)
    .innerJoin(questions, eq(questions.id, bookmarks.itemId))
    .innerJoin(subjects, eq(subjects.id, questions.subjectId))
    .leftJoin(chapters, eq(chapters.id, questions.chapterId))
    .where(and(eq(bookmarks.userId, userId), eq(bookmarks.itemType, "question")))
    .orderBy(desc(bookmarks.createdAt))
    .limit(200);
}

/**
 * Formulas the user starred from the formula sheet. These were being written by
 * the bookmark action but had no read path, so saved formulas were invisible.
 */
export async function getBookmarkedFormulas(userId: string) {
  const db = await getDb();
  return db
    .select({
      bookmarkId: bookmarks.id,
      createdAt: bookmarks.createdAt,
      id: formulas.id,
      title: formulas.title,
      expression: formulas.expression,
      description: formulas.description,
      topic: formulas.topic,
      subjectName: subjects.name,
      subjectCode: subjects.code,
      chapterName: chapters.name,
    })
    .from(bookmarks)
    .innerJoin(formulas, eq(formulas.id, bookmarks.itemId))
    .innerJoin(subjects, eq(subjects.id, formulas.subjectId))
    .leftJoin(chapters, eq(chapters.id, formulas.chapterId))
    .where(and(eq(bookmarks.userId, userId), eq(bookmarks.itemType, "formula")))
    .orderBy(desc(bookmarks.createdAt))
    .limit(200);
}
