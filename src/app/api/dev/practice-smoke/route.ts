import { NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { practiceSessionQuestions, practiceSessions, questions } from "@/lib/db/schema";
import { requireUserId } from "@/lib/auth/session";
import { finishSession, startPracticeSession, submitAnswer } from "@/lib/actions/practice";
import { startMockTest } from "@/lib/actions/mock";

/**
 * Development-only end-to-end harness for the practice engine. Creates a real
 * session for the signed-in user, answers it (deliberately getting some wrong),
 * submits it, and reports what was persisted. Returns 404 in production.
 */
export async function GET(request: Request) {
  if (process.env.NODE_ENV !== "development") return new NextResponse("Not found", { status: 404 });

  const url = new URL(request.url);
  const mode = (url.searchParams.get("mode") ?? "practice") as "practice" | "timed" | "test";
  const count = Number(url.searchParams.get("count") ?? 4);

  const userId = await requireUserId();
  const patternId = url.searchParams.get("pattern");

  const started = patternId
    ? await startMockTest({ patternId })
    : await startPracticeSession({ mode, count, minutes: mode === "practice" ? null : 20 });
  if (!started.ok) return NextResponse.json({ step: "start", error: started.error }, { status: 400 });

  const sessionId = started.data.sessionId;
  const db = await getDb();
  const rows = await db
    .select({ question: questions, position: practiceSessionQuestions.position })
    .from(practiceSessionQuestions)
    .innerJoin(questions, eq(questions.id, practiceSessionQuestions.questionId))
    .where(eq(practiceSessionQuestions.sessionId, sessionId))
    .orderBy(asc(practiceSessionQuestions.position));

  const feedback: unknown[] = [];
  for (const [index, row] of rows.entries()) {
    // Answer correctly on even positions, wrongly on odd ones.
    const correct = row.question.correctAnswer;
    const wrong =
      row.question.questionType === "numerical"
        ? String(Number(correct) + 1)
        : ((row.question.options ?? []) as { key: string }[]).map((o) => o.key).find((key) => key !== correct) ?? "Z";
    const answer = index % 2 === 0 ? correct : wrong;
    const result = await submitAnswer({
      sessionId,
      questionId: row.question.id,
      answer,
      timeTakenSeconds: 20 + index,
      immediateFeedback: !patternId && mode !== "test",
    });
    feedback.push(result.ok ? result.data : { error: result.error });
  }

  const finished = await finishSession(sessionId);
  if (!finished.ok) return NextResponse.json({ step: "finish", error: finished.error }, { status: 400 });

  const [session] = await db
    .select()
    .from(practiceSessions)
    .where(and(eq(practiceSessions.id, sessionId), eq(practiceSessions.userId, userId)))
    .limit(1);

  return NextResponse.json({
    sessionId,
    mode: patternId ? `mock:${patternId}` : mode,
    questions: rows.length,
    feedback: patternId ? feedback.length : feedback,
    persisted: {
      status: session.status,
      correct: session.correct,
      incorrect: session.incorrect,
      skipped: session.skipped,
      accuracy: session.accuracy,
      score: session.score,
      maxScore: session.maxScore,
      durationSeconds: session.durationSeconds,
    },
    resultsUrl: `/practice/session/${sessionId}/results`,
  });
}
