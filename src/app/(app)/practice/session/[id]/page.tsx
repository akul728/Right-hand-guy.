import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { requireOnboardedUser } from "@/lib/auth/session";
import { getSessionWithQuestions } from "@/lib/queries/practice";
import { SessionRunner, type SessionQuestion } from "@/components/practice/session-runner";

export const metadata: Metadata = { title: "Practice session" };
export const dynamic = "force-dynamic";

export default async function SessionPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireOnboardedUser();
  const { id } = await params;

  const data = await getSessionWithQuestions(user.id, id);
  if (!data) notFound();
  if (data.session.status === "completed") redirect(`/practice/session/${id}/results`);

  const questions: SessionQuestion[] = data.rows.map((row) => ({
    id: row.question.id,
    exam: row.question.exam,
    year: row.question.year,
    difficulty: row.question.difficulty,
    questionType: row.question.questionType,
    questionText: row.question.questionText,
    questionImage: row.question.questionImage,
    options: (row.question.options ?? []) as { key: string; text: string }[],
    sourceType: row.question.sourceType,
    source: row.question.source,
    subjectName: row.subjectName,
    subjectCode: row.subjectCode,
    chapterName: row.chapterName,
    topicName: row.topicName,
    position: row.sq.position,
    savedAnswer: row.sq.selectedAnswer,
    markedForReview: row.sq.markedForReview,
    bookmarked: Boolean(row.bookmarkId),
  }));

  return (
    <SessionRunner
      session={{
        id: data.session.id,
        mode: data.session.mode,
        title: data.session.title,
        timeLimitSeconds: data.session.timeLimitSeconds,
        startedAt: new Date(data.session.startedAt).toISOString(),
      }}
      questions={questions}
    />
  );
}
