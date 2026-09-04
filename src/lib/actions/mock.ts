"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { mockTestAttempts, mockTests, practiceSessionQuestions, practiceSessions } from "@/lib/db/schema";
import { buildPaper, checkAvailability, findPattern, type MockSection } from "@/lib/mock/patterns";
import { getPlanLimits } from "@/lib/plan";
import { fail, ok, withUser, type ActionResult } from "./utils";

const sectionSchema = z.object({
  subject: z.string().min(1),
  count: z.coerce.number().int().min(1).max(60),
  difficulty: z.string().optional(),
  questionType: z.string().optional(),
});

const startSchema = z.object({
  patternId: z.string().optional(),
  title: z.string().trim().min(1).max(120).optional(),
  exam: z.string().default("jee-main"),
  kind: z.string().default("custom"),
  durationMinutes: z.coerce.number().int().min(5).max(360).default(60),
  marking: z
    .object({ correct: z.coerce.number().min(1).max(10), incorrect: z.coerce.number().min(-10).max(0) })
    .default({ correct: 4, incorrect: -1 }),
  sections: z.array(sectionSchema).min(1).max(6).optional(),
});

export type StartMockInput = z.input<typeof startSchema>;

/**
 * Assembles a mock paper from the question bank and starts it. If the bank
 * cannot supply the full pattern the paper is shortened — and the user is told
 * exactly how many questions it actually contains.
 */
export async function startMockTest(
  input: StartMockInput,
): Promise<ActionResult<{ sessionId: string; questionCount: number; requested: number }>> {
  return withUser(async (userId) => {
    const parsed = startSchema.safeParse(input);
    if (!parsed.success) return fail("Those mock settings look invalid.");
    const data = parsed.data;

    const pattern = data.patternId ? findPattern(data.patternId) : undefined;
    if (data.patternId && !pattern) return fail("Unknown exam pattern.");

    const sections: MockSection[] = data.sections ?? pattern?.sections ?? [];
    if (sections.length === 0) return fail("Add at least one section.");

    const title = data.title ?? pattern?.title ?? "Custom mock test";
    const durationMinutes = data.sections ? data.durationMinutes : (pattern?.durationMinutes ?? data.durationMinutes);
    const marking = data.sections ? data.marking : (pattern?.marking ?? data.marking);
    const exam = pattern?.exam ?? data.exam;
    const kind = pattern?.kind ?? data.kind;

    const requested = sections.reduce((sum, section) => sum + section.count, 0);
    const { plan, limits } = await getPlanLimits(userId);
    if (requested > limits.mockQuestionsMax) {
      return fail(
        `That paper asks for ${requested} questions; the ${plan} plan allows ${limits.mockQuestionsMax}. Trim a section and try again.`,
      );
    }
    const availability = await checkAvailability(sections);
    const usableSections = availability
      .map((section) => ({ ...section, count: Math.min(section.count, section.available) }))
      .filter((section) => section.count > 0);

    if (usableSections.length === 0) {
      return fail("Your question bank has nothing that matches this pattern yet. Import questions first.");
    }

    const { questionIds, perSection } = await buildPaper(usableSections);
    if (questionIds.length === 0) return fail("Could not assemble a paper from the current bank.");

    const db = await getDb();
    const [mock] = await db
      .insert(mockTests)
      .values({
        userId,
        title,
        kind,
        exam,
        config: {
          patternId: data.patternId ?? null,
          sections: usableSections.map((section, index) => ({
            subject: section.subject,
            subjectName: section.subjectName,
            requested: section.count,
            included: perSection[index] ?? 0,
            difficulty: section.difficulty ?? null,
          })),
          requested,
        },
        durationMinutes,
        totalQuestions: questionIds.length,
        marking,
      })
      .returning({ id: mockTests.id });

    const [session] = await db
      .insert(practiceSessions)
      .values({
        userId,
        mode: "mock",
        title,
        config: { mockTestId: mock.id, patternId: data.patternId ?? null, marking },
        exam,
        questionCount: questionIds.length,
        timeLimitSeconds: durationMinutes * 60,
        status: "in_progress",
      })
      .returning({ id: practiceSessions.id });

    await db.insert(practiceSessionQuestions).values(
      questionIds.map((questionId, index) => ({
        sessionId: session.id,
        questionId,
        position: index,
      })),
    );

    await db.insert(mockTestAttempts).values({
      userId,
      mockTestId: mock.id,
      sessionId: session.id,
      status: "in_progress",
      maxScore: questionIds.length * marking.correct,
    });

    revalidatePath("/practice/mock");
    return ok({ sessionId: session.id, questionCount: questionIds.length, requested });
  });
}

export async function deleteMockAttempt(attemptId: string): Promise<ActionResult<undefined>> {
  return withUser(async (userId) => {
    const db = await getDb();
    const [attempt] = await db
      .select({ id: mockTestAttempts.id, sessionId: mockTestAttempts.sessionId })
      .from(mockTestAttempts)
      .where(and(eq(mockTestAttempts.id, attemptId), eq(mockTestAttempts.userId, userId)))
      .limit(1);
    if (!attempt) return fail("Attempt not found.");

    await db.delete(mockTestAttempts).where(eq(mockTestAttempts.id, attemptId));
    if (attempt.sessionId) {
      await db
        .update(practiceSessions)
        .set({ status: "abandoned" })
        .where(and(eq(practiceSessions.id, attempt.sessionId), eq(practiceSessions.userId, userId)));
    }
    revalidatePath("/practice/mock");
    return ok(undefined, "Attempt removed");
  });
}
