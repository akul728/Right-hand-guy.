import "server-only";
import { and, asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import {
  mockTestAttempts,
  mockTests,
  practiceSessionQuestions,
  practiceSessions,
  questions,
  subjects,
} from "@/lib/db/schema";
import type { SectionResult } from "@/lib/mock/patterns";

export async function getResumableMock(userId: string) {
  const db = await getDb();
  const [row] = await db
    .select({
      attemptId: mockTestAttempts.id,
      sessionId: mockTestAttempts.sessionId,
      title: mockTests.title,
      startedAt: mockTestAttempts.startedAt,
      durationMinutes: mockTests.durationMinutes,
      totalQuestions: mockTests.totalQuestions,
    })
    .from(mockTestAttempts)
    .innerJoin(mockTests, eq(mockTests.id, mockTestAttempts.mockTestId))
    .where(and(eq(mockTestAttempts.userId, userId), eq(mockTestAttempts.status, "in_progress")))
    .orderBy(desc(mockTestAttempts.startedAt))
    .limit(1);
  return row ?? null;
}

export async function getMockHistory(userId: string, limit = 25) {
  const db = await getDb();
  return db
    .select({
      attemptId: mockTestAttempts.id,
      sessionId: mockTestAttempts.sessionId,
      status: mockTestAttempts.status,
      score: mockTestAttempts.score,
      maxScore: mockTestAttempts.maxScore,
      accuracy: mockTestAttempts.accuracy,
      correct: mockTestAttempts.correct,
      incorrect: mockTestAttempts.incorrect,
      skipped: mockTestAttempts.skipped,
      timeTakenSeconds: mockTestAttempts.timeTakenSeconds,
      submittedAt: mockTestAttempts.submittedAt,
      startedAt: mockTestAttempts.startedAt,
      title: mockTests.title,
      exam: mockTests.exam,
      kind: mockTests.kind,
      durationMinutes: mockTests.durationMinutes,
      totalQuestions: mockTests.totalQuestions,
    })
    .from(mockTestAttempts)
    .innerJoin(mockTests, eq(mockTests.id, mockTestAttempts.mockTestId))
    .where(eq(mockTestAttempts.userId, userId))
    .orderBy(desc(mockTestAttempts.startedAt))
    .limit(limit);
}

/** Section-by-section breakdown of a finished mock, from the stored answers. */
export async function getSectionResults(userId: string, sessionId: string): Promise<SectionResult[]> {
  const db = await getDb();
  const rows = await db
    .select({
      subjectCode: subjects.code,
      subjectName: subjects.name,
      selectedAnswer: practiceSessionQuestions.selectedAnswer,
      isCorrect: practiceSessionQuestions.isCorrect,
      timeTakenSeconds: practiceSessionQuestions.timeTakenSeconds,
      marksCorrect: questions.marksCorrect,
      marksIncorrect: questions.marksIncorrect,
    })
    .from(practiceSessionQuestions)
    .innerJoin(questions, eq(questions.id, practiceSessionQuestions.questionId))
    .innerJoin(subjects, eq(subjects.id, questions.subjectId))
    .innerJoin(practiceSessions, eq(practiceSessions.id, practiceSessionQuestions.sessionId))
    .where(and(eq(practiceSessionQuestions.sessionId, sessionId), eq(practiceSessions.userId, userId)))
    .orderBy(asc(practiceSessionQuestions.position));

  const map = new Map<string, SectionResult>();
  for (const row of rows) {
    const entry =
      map.get(row.subjectCode) ??
      ({
        subject: row.subjectCode,
        subjectName: row.subjectName,
        total: 0,
        attempted: 0,
        correct: 0,
        incorrect: 0,
        score: 0,
        accuracy: 0,
        timeSeconds: 0,
      } satisfies SectionResult);

    entry.total += 1;
    entry.timeSeconds += row.timeTakenSeconds;
    if (row.selectedAnswer) {
      entry.attempted += 1;
      if (row.isCorrect) {
        entry.correct += 1;
        entry.score += row.marksCorrect;
      } else {
        entry.incorrect += 1;
        entry.score += row.marksIncorrect;
      }
    }
    map.set(row.subjectCode, entry);
  }

  return [...map.values()].map((entry) => ({
    ...entry,
    accuracy: entry.attempted > 0 ? Math.round((entry.correct / entry.attempted) * 1000) / 10 : 0,
  }));
}
