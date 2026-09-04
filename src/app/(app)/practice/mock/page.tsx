import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, ClipboardList, Settings2, Timer } from "lucide-react";
import { requireOnboardedUser } from "@/lib/auth/session";
import { getMockHistory, getResumableMock } from "@/lib/queries/mock";
import { checkAvailability, MOCK_PATTERNS } from "@/lib/mock/patterns";
import { PageHeader } from "@/components/layout/page-header";
import { Card, SectionHeading } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import { TrendAreaChart } from "@/components/charts";
import { StartPatternButton } from "@/components/practice/start-pattern-button";
import { formatSeconds, relativeTime } from "@/lib/utils/format";

export const metadata: Metadata = { title: "Mock tests" };
export const dynamic = "force-dynamic";

export default async function MockPage() {
  const user = await requireOnboardedUser();
  const [history, resumable] = await Promise.all([getMockHistory(user.id), getResumableMock(user.id)]);

  const availability = await Promise.all(
    MOCK_PATTERNS.map(async (pattern) => {
      const sections = await checkAvailability(pattern.sections);
      const available = sections.reduce((sum, section) => sum + Math.min(section.count, section.available), 0);
      const requested = sections.reduce((sum, section) => sum + section.count, 0);
      return { pattern, available, requested };
    }),
  );

  const completed = history.filter((attempt) => attempt.status === "completed");
  const trend = completed
    .slice()
    .reverse()
    .map((attempt) => ({
      label: attempt.submittedAt ? new Date(attempt.submittedAt).toLocaleDateString(undefined, { day: "numeric", month: "short" }) : "",
      value: Math.round(attempt.accuracy),
    }));

  const best = completed.reduce((max, attempt) => Math.max(max, attempt.score), 0);
  const avgAccuracy =
    completed.length > 0 ? Math.round(completed.reduce((sum, a) => sum + a.accuracy, 0) / completed.length) : 0;

  return (
    <>
      <PageHeader
        eyebrow="Practice"
        title="Mock tests"
        description="Full-length, timed, exam-shaped papers assembled from your own question bank."
        backHref="/practice"
        backLabel="Practice"
        actions={
          <Link href="/practice/mock/new" className={buttonStyles({ variant: "outline" })}>
            <Settings2 className="h-4 w-4" /> Custom paper
          </Link>
        }
      />

      {resumable?.sessionId ? (
        <Card className="mb-5 flex flex-wrap items-center justify-between gap-3 border-amber-200 bg-amber-50/60 p-4 dark:border-amber-500/30 dark:bg-amber-500/5">
          <div>
            <p className="text-sm font-semibold">Unfinished paper — {resumable.title}</p>
            <p className="text-xs text-fg-muted">
              Started {relativeTime(resumable.startedAt)} · the clock keeps running from when you began.
            </p>
          </div>
          <Link href={`/practice/session/${resumable.sessionId}`} className={buttonStyles({ variant: "primary", size: "sm" })}>
            Resume paper <ArrowRight className="h-4 w-4" />
          </Link>
        </Card>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {availability.map(({ pattern, available, requested }) => (
          <Card key={pattern.id} className="flex flex-col p-4">
            <div className="flex items-start justify-between gap-2">
              <p className="text-sm font-semibold">{pattern.title}</p>
              <Badge tone={pattern.exam === "jee-advanced" ? "warning" : "brand"}>
                {pattern.exam === "jee-advanced" ? "Advanced" : "Main"}
              </Badge>
            </div>
            <p className="mt-1.5 flex-1 text-xs leading-relaxed text-fg-muted">{pattern.description}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-fg-subtle">
              <span className="inline-flex items-center gap-1">
                <Timer className="h-3.5 w-3.5" aria-hidden /> {pattern.durationMinutes} min
              </span>
              <span>
                +{pattern.marking.correct} / {pattern.marking.incorrect}
              </span>
            </div>
            {available < requested ? (
              <p className="mt-2 rounded-lg bg-amber-50 px-2 py-1.5 text-[11px] text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
                Bank has {available} of {requested} — the paper will be shortened, not padded.
              </p>
            ) : null}
            <StartPatternButton
              patternId={pattern.id}
              label={available === 0 ? "No questions available" : "Start paper"}
              className="mt-3 w-full"
            />
          </Card>
        ))}
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_320px]">
        <Card>
          <div className="p-5 pb-3">
            <SectionHeading title="Your attempts" description="Scores are computed from the answers you submitted." className="mb-0" />
          </div>
          {history.length === 0 ? (
            <div className="p-5 pt-0">
              <EmptyState
                compact
                icon={ClipboardList}
                title="No mock attempts yet"
                description="Take one full paper — it tells you more about your prep than a week of casual practice."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-y border-line bg-surface-2 text-left text-xs uppercase tracking-wide text-fg-subtle">
                  <tr>
                    <th className="p-3 font-semibold">Paper</th>
                    <th className="p-3 text-right font-semibold">Score</th>
                    <th className="p-3 text-right font-semibold">Accuracy</th>
                    <th className="hidden p-3 text-right font-semibold sm:table-cell">Time</th>
                    <th className="hidden p-3 text-right font-semibold md:table-cell">When</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((attempt) => (
                    <tr key={attempt.attemptId} className="border-b border-line last:border-0 hover:bg-surface-2">
                      <td className="p-3">
                        {attempt.sessionId ? (
                          <Link
                            href={
                              attempt.status === "completed"
                                ? `/practice/session/${attempt.sessionId}/results`
                                : `/practice/session/${attempt.sessionId}`
                            }
                            className="font-medium text-fg hover:text-brand"
                          >
                            {attempt.title}
                          </Link>
                        ) : (
                          <span className="font-medium">{attempt.title}</span>
                        )}
                        <p className="text-xs text-fg-muted">
                          {attempt.totalQuestions} questions
                          {attempt.status !== "completed" ? " · in progress" : ""}
                        </p>
                      </td>
                      <td className="p-3 text-right tabular-nums">
                        {attempt.status === "completed" ? `${Math.round(attempt.score)} / ${Math.round(attempt.maxScore)}` : "—"}
                      </td>
                      <td className="p-3 text-right">
                        {attempt.status === "completed" ? (
                          <Badge tone={attempt.accuracy >= 75 ? "success" : attempt.accuracy >= 50 ? "warning" : "danger"}>
                            {Math.round(attempt.accuracy)}%
                          </Badge>
                        ) : (
                          <Badge tone="neutral">Open</Badge>
                        )}
                      </td>
                      <td className="hidden p-3 text-right tabular-nums text-fg-muted sm:table-cell">
                        {attempt.status === "completed" ? formatSeconds(attempt.timeTakenSeconds) : "—"}
                      </td>
                      <td className="hidden p-3 text-right text-fg-muted md:table-cell">
                        {relativeTime(attempt.submittedAt ?? attempt.startedAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <div className="space-y-5">
          {completed.length >= 2 ? (
            <Card className="p-5">
              <SectionHeading title="Accuracy across papers" className="mb-3" />
              <TrendAreaChart data={trend} dataKey="value" name="Accuracy" unit="%" height={180} />
            </Card>
          ) : null}

          <Card className="p-5">
            <SectionHeading title="Mock summary" className="mb-3" />
            {completed.length === 0 ? (
              <p className="text-sm text-fg-muted">Finish a paper and your averages will appear here.</p>
            ) : (
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-fg-muted">Papers completed</dt>
                  <dd className="font-semibold tabular-nums">{completed.length}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-fg-muted">Best score</dt>
                  <dd className="font-semibold tabular-nums">{Math.round(best)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-fg-muted">Average accuracy</dt>
                  <dd className="font-semibold tabular-nums">{avgAccuracy}%</dd>
                </div>
              </dl>
            )}
          </Card>

          <Card className="p-4">
            <p className="text-xs leading-relaxed text-fg-muted">
              Papers are assembled from the questions in your bank. Patterns describe timing and marking only — no
              question here is presented as an official paper unless you imported it yourself.
            </p>
          </Card>
        </div>
      </div>
    </>
  );
}
