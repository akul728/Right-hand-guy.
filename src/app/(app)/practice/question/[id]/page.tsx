import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { and, desc, eq, gt, asc } from "drizzle-orm";
import { requireOnboardedUser } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { bookmarks, questionAttempts, questions } from "@/lib/db/schema";
import { getQuestionDetail } from "@/lib/questions/service";
import { PageHeader } from "@/components/layout/page-header";
import { SingleQuestion } from "@/components/practice/single-question";

export const metadata: Metadata = { title: "Question" };
export const dynamic = "force-dynamic";

export default async function QuestionPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireOnboardedUser();
  const { id } = await params;

  const question = await getQuestionDetail(id);
  if (!question || !question.isActive) notFound();

  const db = await getDb();
  const [bookmarkRow] = await db
    .select({ id: bookmarks.id })
    .from(bookmarks)
    .where(and(eq(bookmarks.userId, user.id), eq(bookmarks.itemType, "question"), eq(bookmarks.itemId, id)))
    .limit(1);

  const attempts = await db
    .select({
      id: questionAttempts.id,
      isCorrect: questionAttempts.isCorrect,
      selectedAnswer: questionAttempts.selectedAnswer,
      attemptedAt: questionAttempts.attemptedAt,
    })
    .from(questionAttempts)
    .where(and(eq(questionAttempts.userId, user.id), eq(questionAttempts.questionId, id)))
    .orderBy(desc(questionAttempts.attemptedAt))
    .limit(5);

  const [next] = await db
    .select({ id: questions.id })
    .from(questions)
    .where(and(eq(questions.isActive, true), eq(questions.subjectId, question.subjectId), gt(questions.id, id)))
    .orderBy(asc(questions.id))
    .limit(1);

  return (
    <>
      <PageHeader
        eyebrow={question.subjectName}
        title={question.chapterName ?? "Question"}
        description={question.topicName ?? undefined}
        backHref="/practice/questions"
        backLabel="Question bank"
      />
      <SingleQuestion
        question={{
          id: question.id,
          exam: question.exam,
          year: question.year,
          difficulty: question.difficulty,
          questionType: question.questionType,
          questionText: question.questionText,
          questionImage: question.questionImage,
          options: (question.options ?? []) as { key: string; text: string }[],
          sourceType: question.sourceType,
          source: question.source,
          subjectName: question.subjectName,
          subjectCode: question.subjectCode,
          chapterName: question.chapterName,
          topicName: question.topicName,
          concepts: question.concepts ?? [],
        }}
        bookmarked={Boolean(bookmarkRow)}
        pastAttempts={attempts.map((attempt) => ({
          id: attempt.id,
          isCorrect: attempt.isCorrect,
          selectedAnswer: attempt.selectedAnswer,
          attemptedAt: new Date(attempt.attemptedAt).toISOString(),
        }))}
        nextHref={next ? `/practice/question/${next.id}` : null}
      />
    </>
  );
}
