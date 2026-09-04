import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, Bug } from "lucide-react";
import { requireOnboardedUser } from "@/lib/auth/session";
import { getMistakeBreakdown, getDifficultyBreakdown, getChapterPerformance } from "@/lib/analytics/stats";
import { getMistakeBook } from "@/lib/queries/practice";
import { PageHeader } from "@/components/layout/page-header";
import { Card, SectionHeading } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import { DonutChart, SimpleBarChart } from "@/components/charts";
import { MISTAKE_TYPES } from "@/lib/config";
import { relativeTime } from "@/lib/utils/format";

export const metadata: Metadata = { title: "Mistake analytics" };
export const dynamic = "force-dynamic";

const PALETTE = [
  "var(--brand)",
  "var(--danger)",
  "var(--warning)",
  "var(--success)",
  "var(--info)",
  "#a855f7",
  "#f97316",
  "#14b8a6",
];

export default async function MistakeAnalyticsPage() {
  const user = await requireOnboardedUser();
  const [breakdown, difficulty, chapters, mistakes] = await Promise.all([
    getMistakeBreakdown(user.id),
    getDifficultyBreakdown(user.id),
    getChapterPerformance(user.id),
    getMistakeBook(user.id, { status: "active" }),
  ]);

  if (mistakes.length === 0 && breakdown.length === 0) {
    return (
      <>
        <PageHeader eyebrow="Analytics" title="Mistake patterns" backHref="/analytics" backLabel="Analytics" />
        <EmptyState
          icon={Bug}
          title="No mistakes logged"
          description="Every wrong answer is captured automatically with the reason you pick. Once there are a few, the patterns show up here."
          actionLabel="Practise"
          actionHref="/practice/new"
        />
      </>
    );
  }

  const labelFor = (value: string) => MISTAKE_TYPES.find((type) => type.value === value)?.label ?? value;
  const total = breakdown.reduce((sum, row) => sum + row.count, 0);
  const top = breakdown[0];

  const chapterCounts = new Map<string, { name: string; count: number }>();
  for (const mistake of mistakes) {
    const key = mistake.chapterName ?? "Unassigned";
    const entry = chapterCounts.get(key) ?? { name: key, count: 0 };
    entry.count += 1;
    chapterCounts.set(key, entry);
  }
  const topChapters = [...chapterCounts.values()].sort((a, b) => b.count - a.count).slice(0, 8);

  return (
    <>
      <PageHeader
        eyebrow="Analytics"
        title="Mistake patterns"
        description="Why you get things wrong matters more than how often — the fix is different for each reason."
        backHref="/analytics"
        backLabel="Analytics"
        actions={
          <Link href="/practice/mistakes" className={buttonStyles({ variant: "outline" })}>
            Open mistake book
          </Link>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          <Card className="p-5">
            <SectionHeading title="Why you got them wrong" description={`${total} categorised mistakes.`} className="mb-3" />
            {breakdown.length === 0 ? (
              <p className="text-sm text-fg-muted">
                None of your mistakes have a reason attached yet. Tag a few in the mistake book — that is where the
                insight comes from.
              </p>
            ) : (
              <DonutChart
                data={breakdown.map((row, index) => ({
                  label: labelFor(row.type),
                  value: row.count,
                  color: PALETTE[index % PALETTE.length],
                }))}
                height={260}
              />
            )}
          </Card>

          {topChapters.length > 0 ? (
            <Card className="p-5">
              <SectionHeading title="Where they cluster" className="mb-3" />
              <SimpleBarChart
                data={topChapters.map((chapter) => ({ label: chapter.name, count: chapter.count }))}
                dataKey="count"
                name="Mistakes"
                layout="vertical"
                height={Math.max(180, topChapters.length * 46)}
                colors={["var(--danger)"]}
              />
            </Card>
          ) : null}
        </div>

        <div className="space-y-5">
          {top ? (
            <Card className="border-brand/40 bg-brand-soft p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-brand">Biggest leak</p>
              <p className="mt-2 text-sm font-semibold">{labelFor(top.type)}</p>
              <p className="mt-1 text-xs leading-relaxed text-fg-muted">
                {top.count} of your {total} tagged mistakes.{" "}
                {MISTAKE_TYPES.find((type) => type.value === top.type)?.hint ?? ""}
              </p>
              <Link href="/practice/new?mode=mistake&count=10" className={buttonStyles({ className: "mt-3 w-full" })}>
                Re-attempt 10 mistakes <ArrowRight className="h-4 w-4" />
              </Link>
            </Card>
          ) : null}

          <Card className="p-5">
            <SectionHeading title="By difficulty" className="mb-3" />
            <ul className="space-y-2 text-sm">
              {difficulty.map((row) => (
                <li key={row.difficulty} className="flex items-center justify-between gap-2">
                  <span className="capitalize text-fg-muted">{row.difficulty}</span>
                  <span className="flex items-center gap-2">
                    <Badge tone={row.accuracy >= 70 ? "success" : row.accuracy >= 50 ? "warning" : "danger"}>
                      {row.accuracy}%
                    </Badge>
                    <span className="text-xs tabular-nums text-fg-subtle">{row.attempts} attempts</span>
                  </span>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="p-5">
            <SectionHeading title="Oldest unrevised" className="mb-3" />
            {mistakes.length === 0 ? (
              <p className="text-sm text-fg-muted">Nothing outstanding.</p>
            ) : (
              <ul className="space-y-2">
                {[...mistakes]
                  .sort(
                    (a, b) =>
                      new Date(a.lastAttemptedAt ?? 0).getTime() - new Date(b.lastAttemptedAt ?? 0).getTime(),
                  )
                  .slice(0, 5)
                  .map((mistake) => (
                    <li key={mistake.id} className="text-sm">
                      <Link href={`/practice/question/${mistake.questionId}`} className="hover:text-brand">
                        <span className="line-clamp-1 font-medium">{mistake.questionText}</span>
                      </Link>
                      <span className="text-xs text-fg-subtle">
                        {mistake.chapterName ?? mistake.subjectName} · wrong {mistake.timesIncorrect}×
                        {mistake.lastAttemptedAt ? ` · ${relativeTime(mistake.lastAttemptedAt)}` : ""}
                      </span>
                    </li>
                  ))}
              </ul>
            )}
          </Card>

          <Card className="p-4">
            <p className="text-xs leading-relaxed text-fg-muted">
              {chapters.filter((chapter) => chapter.verdict === "weak").length} chapters currently sit below the weak
              threshold with enough attempts to be sure. Mistakes concentrated in one chapter usually mean a concept
              gap, not carelessness.
            </p>
          </Card>
        </div>
      </div>
    </>
  );
}
