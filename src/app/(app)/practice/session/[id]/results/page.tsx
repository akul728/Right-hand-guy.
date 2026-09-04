import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { and, desc, eq, sql } from "drizzle-orm";
import { ArrowRight, Bug, RefreshCw, Target, Timer, TrendingUp } from "lucide-react";
import { requireOnboardedUser } from "@/lib/auth/session";
import { getSessionWithQuestions } from "@/lib/queries/practice";
import { getDb } from "@/lib/db";
import { practiceSessions, questionAttempts } from "@/lib/db/schema";
import { PageHeader } from "@/components/layout/page-header";
import { Card, SectionHeading } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { ProgressRing } from "@/components/ui/progress";
import { ResultsReview, type ReviewItem } from "@/components/practice/results-review";
import { getSectionResults } from "@/lib/queries/mock";
import { cn } from "@/lib/utils/cn";
import { formatSeconds } from "@/lib/utils/format";
import { subjectTheme } from "@/lib/config";

export const metadata: Metadata = { title: "Session results" };
export const dynamic = "force-dynamic";

export default async function ResultsPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireOnboardedUser();
  const { id } = await params;

  const data = await getSessionWithQuestions(user.id, id);
  if (!data) notFound();
  if (data.session.status === "in_progress") redirect(`/practice/session/${id}`);

  const db = await getDb();
  const attempts = await db
    .select({ questionId: questionAttempts.questionId, mistakeType: questionAttempts.mistakeType })
    .from(questionAttempts)
    .where(and(eq(questionAttempts.userId, user.id), eq(questionAttempts.sessionId, id)));
  const mistakeTypeByQuestion = new Map(attempts.map((a) => [a.questionId, a.mistakeType]));

  const session = data.session;
  const attempted = session.correct + session.incorrect;
  const accuracy = Number(session.accuracy ?? 0);

  const items: ReviewItem[] = data.rows.map((row) => ({
    id: row.question.id,
    position: row.sq.position,
    questionText: row.question.questionText,
    options: (row.question.options ?? []) as { key: string; text: string }[],
    questionType: row.question.questionType,
    correctAnswer: row.question.correctAnswer,
    solution: row.question.solution,
    selectedAnswer: row.sq.selectedAnswer,
    isCorrect: row.sq.isCorrect,
    timeTakenSeconds: row.sq.timeTakenSeconds,
    difficulty: row.question.difficulty,
    subjectName: row.subjectName,
    chapterName: row.chapterName,
    concepts: row.question.concepts ?? [],
    mistakeType: mistakeTypeByQuestion.get(row.question.id) ?? null,
    bookmarked: Boolean(row.bookmarkId),
  }));

  // Per-chapter breakdown of this session, computed from the stored rows.
  const byChapter = new Map<string, { name: string; subject: string; total: number; correct: number }>();
  for (const row of data.rows) {
    const key = row.chapterName ?? row.subjectName;
    const entry = byChapter.get(key) ?? { name: key, subject: row.subjectCode, total: 0, correct: 0 };
    entry.total += 1;
    if (row.sq.isCorrect) entry.correct += 1;
    byChapter.set(key, entry);
  }
  const chapterRows = [...byChapter.values()].sort((a, b) => a.correct / a.total - b.correct / b.total);

  // How this compares with the user's previous sessions of the same mode.
  const [previous] = await db
    .select({ accuracy: practiceSessions.accuracy })
    .from(practiceSessions)
    .where(
      and(
        eq(practiceSessions.userId, user.id),
        eq(practiceSessions.status, "completed"),
        eq(practiceSessions.mode, session.mode),
        sql`${practiceSessions.completedAt} < ${session.completedAt ?? new Date()}`,
      ),
    )
    .orderBy(desc(practiceSessions.completedAt))
    .limit(1);
  const delta = previous ? Math.round(accuracy - Number(previous.accuracy ?? 0)) : null;

  const sections = session.mode === "mock" ? await getSectionResults(user.id, id) : [];
  const wrongIds = data.rows.filter((r) => r.sq.isCorrect === false).map((r) => r.question.id);
  const avgSeconds = attempted > 0 ? Math.round(session.durationSeconds / Math.max(1, attempted)) : 0;

  return (
    <>
      <PageHeader
        eyebrow={session.mode === "mock" ? "Mock test" : "Session complete"}
        title={session.title}
        description="Every number below comes from the answers you just submitted."
        backHref="/practice"
        backLabel="Practice"
        actions={
          <>
            {wrongIds.length > 0 ? (
              <Link href="/practice/new?mode=mistake&count=10" className={buttonStyles({ variant: "outline" })}>
                <Bug className="h-4 w-4" /> Revise mistakes
              </Link>
            ) : null}
            <Link href="/practice/new" className={buttonStyles({ variant: "primary" })}>
              <RefreshCw className="h-4 w-4" /> Practise again
            </Link>
          </>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
        <div className="space-y-5">
          <Card className="flex flex-col items-center p-6">
            <ProgressRing value={accuracy} size={132}>
              <span className="text-3xl font-semibold tabular-nums text-fg">{Math.round(accuracy)}%</span>
              <span className="text-xs text-fg-muted">accuracy</span>
            </ProgressRing>
            <div className="mt-4 grid w-full grid-cols-3 gap-2 text-center">
              <ScoreCell label="Correct" value={session.correct} tone="success" />
              <ScoreCell label="Wrong" value={session.incorrect} tone="danger" />
              <ScoreCell label="Skipped" value={session.skipped} tone="muted" />
            </div>
            {delta !== null ? (
              <p
                className={cn(
                  "mt-4 flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium",
                  delta >= 0
                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
                    : "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300",
                )}
              >
                <TrendingUp className={cn("h-3.5 w-3.5", delta < 0 && "rotate-180")} aria-hidden />
                {delta >= 0 ? "+" : ""}
                {delta}% vs your last {session.mode} session
              </p>
            ) : null}
          </Card>

          <Card className="p-5">
            <SectionHeading title="Session facts" className="mb-3" />
            <dl className="space-y-2.5 text-sm">
              <Row icon={Target} label="Score" value={`${session.score} / ${session.maxScore}`} />
              <Row icon={Timer} label="Total time" value={formatSeconds(session.durationSeconds)} />
              <Row icon={Timer} label="Avg / question" value={`${avgSeconds}s`} />
              <Row icon={Target} label="Attempted" value={`${attempted} / ${session.questionCount}`} />
            </dl>
          </Card>

          {sections.length > 0 ? (
            <Card className="p-5">
              <SectionHeading title="Sectional analysis" description="Where the marks came from." className="mb-3" />
              <ul className="space-y-3">
                {sections.map((section) => (
                  <li key={section.subject} className="rounded-xl border border-line p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold">{section.subjectName}</p>
                      <span className="text-sm font-semibold tabular-nums">{Math.round(section.score)}</span>
                    </div>
                    <p className="mt-1 text-xs text-fg-muted">
                      {section.correct} correct · {section.incorrect} wrong · {section.total - section.attempted} skipped
                    </p>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-3">
                      <div
                        className={cn("h-full rounded-full", subjectTheme(section.subject).bar)}
                        style={{ width: `${Math.round(section.accuracy)}%` }}
                      />
                    </div>
                    <p className="mt-1.5 text-[11px] text-fg-subtle">
                      {Math.round(section.accuracy)}% accuracy ·{" "}
                      {section.attempted > 0 ? Math.round(section.timeSeconds / section.attempted) : 0}s per attempted
                      question
                    </p>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          {chapterRows.length > 1 ? (
            <Card className="p-5">
              <SectionHeading title="By chapter" className="mb-3" />
              <ul className="space-y-2.5">
                {chapterRows.map((chapter) => {
                  const pct = Math.round((chapter.correct / chapter.total) * 100);
                  const theme = subjectTheme(chapter.subject);
                  return (
                    <li key={chapter.name}>
                      <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                        <span className="truncate font-medium text-fg">{chapter.name}</span>
                        <span className="tabular-nums text-fg-muted">
                          {chapter.correct}/{chapter.total}
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-surface-3">
                        <div className={cn("h-full rounded-full", theme.bar)} style={{ width: `${pct}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
              {chapterRows[0] && chapterRows[0].correct / chapterRows[0].total < 0.6 ? (
                <Link
                  href={`/practice/new?count=10`}
                  className={cn(buttonStyles({ variant: "soft", size: "sm" }), "mt-4 w-full")}
                >
                  Drill {chapterRows[0].name} <ArrowRight className="h-4 w-4" />
                </Link>
              ) : null}
            </Card>
          ) : null}
        </div>

        <Card className="p-5">
          <SectionHeading
            title="Question review"
            description="Open any question to see the full solution and tag why you missed it."
          />
          <div className="mt-4">
            <ResultsReview items={items} />
          </div>
        </Card>
      </div>
    </>
  );
}

function ScoreCell({ label, value, tone }: { label: string; value: number; tone: "success" | "danger" | "muted" }) {
  return (
    <div className="rounded-xl bg-surface-2 p-2.5">
      <p
        className={cn(
          "text-lg font-semibold tabular-nums",
          tone === "success" && "text-success",
          tone === "danger" && "text-danger",
          tone === "muted" && "text-fg-muted",
        )}
      >
        {value}
      </p>
      <p className="text-[11px] text-fg-muted">{label}</p>
    </div>
  );
}

function Row({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="flex items-center gap-2 text-fg-muted">
        <Icon className="h-4 w-4" aria-hidden /> {label}
      </dt>
      <dd className="font-semibold tabular-nums text-fg">{value}</dd>
    </div>
  );
}
