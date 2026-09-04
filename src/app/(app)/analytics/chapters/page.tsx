import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, Target } from "lucide-react";
import { requireOnboardedUser } from "@/lib/auth/session";
import { getChapterPerformance, MIN_SAMPLE_FOR_VERDICT, verdictLabel } from "@/lib/analytics/stats";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import { cn } from "@/lib/utils/cn";
import { subjectTheme } from "@/lib/config";
import { relativeTime } from "@/lib/utils/format";

export const metadata: Metadata = { title: "Chapter analytics" };
export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function ChapterAnalyticsPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireOnboardedUser();
  const params = await searchParams;
  const view = (Array.isArray(params.view) ? params.view[0] : params.view) ?? "weak";

  const chapters = await getChapterPerformance(user.id);
  const attempted = chapters.filter((chapter) => chapter.attempts > 0);

  if (attempted.length === 0) {
    return (
      <>
        <PageHeader eyebrow="Analytics" title="Chapter strength" backHref="/analytics" backLabel="Analytics" />
        <EmptyState
          icon={Target}
          title="No chapter data yet"
          description="Chapters appear here once you have attempted questions from them."
          actionLabel="Start practising"
          actionHref="/practice/new"
        />
      </>
    );
  }

  const reliable = attempted.filter((chapter) => chapter.attempts >= MIN_SAMPLE_FOR_VERDICT);
  const thin = attempted.filter((chapter) => chapter.attempts < MIN_SAMPLE_FOR_VERDICT);
  const untouched = chapters.filter((chapter) => chapter.attempts === 0);

  const lists = {
    weak: [...reliable].filter((c) => c.verdict === "weak").sort((a, b) => a.accuracy - b.accuracy),
    strong: [...reliable].filter((c) => c.verdict === "strong").sort((a, b) => b.accuracy - a.accuracy),
    all: [...attempted].sort((a, b) => a.accuracy - b.accuracy),
    untouched,
  };
  const active = (lists as Record<string, typeof attempted>)[view] ?? lists.weak;

  const tabs = [
    { value: "weak", label: `Weak (${lists.weak.length})` },
    { value: "strong", label: `Strong (${lists.strong.length})` },
    { value: "all", label: `All attempted (${lists.all.length})` },
    { value: "untouched", label: `Never attempted (${untouched.length})` },
  ];

  return (
    <>
      <PageHeader
        eyebrow="Analytics"
        title="Chapter strength"
        description={`A chapter is only judged after ${MIN_SAMPLE_FOR_VERDICT} attempts — anything below that is labelled as too small a sample.`}
        backHref="/analytics"
        backLabel="Analytics"
      />

      <div className="mb-4 flex flex-wrap gap-1.5">
        {tabs.map((tab) => (
          <Link
            key={tab.value}
            href={`/analytics/chapters?view=${tab.value}`}
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
              view === tab.value ? "border-brand bg-brand text-white" : "border-line bg-surface text-fg-muted hover:text-fg",
            )}
          >
            {tab.label}
          </Link>
        ))}
      </div>

      {active.length === 0 ? (
        <EmptyState
          compact
          title={view === "weak" ? "No weak chapters at the moment" : "Nothing in this list"}
          description={
            view === "weak"
              ? `Nothing with at least ${MIN_SAMPLE_FOR_VERDICT} attempts is currently below the weak threshold. Keep the sample sizes growing.`
              : "Try another tab."
          }
        />
      ) : (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {active.map((chapter) => (
            <Card key={chapter.chapterId} className="flex flex-col p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{chapter.chapterName}</p>
                  <p className="flex items-center gap-1.5 text-xs text-fg-muted">
                    <span className={cn("h-1.5 w-1.5 rounded-full", subjectTheme(chapter.subjectCode).dot)} aria-hidden />
                    {chapter.subjectName}
                  </p>
                </div>
                <Badge
                  tone={
                    chapter.verdict === "strong"
                      ? "success"
                      : chapter.verdict === "weak"
                        ? "danger"
                        : chapter.verdict === "average"
                          ? "warning"
                          : "neutral"
                  }
                >
                  {verdictLabel[chapter.verdict]}
                </Badge>
              </div>

              {chapter.attempts > 0 ? (
                <>
                  <div className="mt-3 flex items-baseline gap-2">
                    <span className="text-2xl font-semibold tabular-nums">{Math.round(chapter.accuracy)}%</span>
                    <span className="text-xs text-fg-subtle">{chapter.attempts} attempts</span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-3">
                    <div
                      className={cn("h-full rounded-full", subjectTheme(chapter.subjectCode).bar)}
                      style={{ width: `${Math.min(100, chapter.accuracy)}%` }}
                    />
                  </div>
                  <p className="mt-2 text-[11px] text-fg-subtle">
                    {Math.round(chapter.avgTimeSeconds)}s per question
                    {chapter.lastPracticedAt ? ` · last ${relativeTime(chapter.lastPracticedAt)}` : ""}
                  </p>
                </>
              ) : (
                <p className="mt-3 flex-1 text-xs text-fg-muted">
                  Not attempted yet — no accuracy to report, which is itself worth acting on.
                </p>
              )}

              <Link
                href={`/practice/new?chapter=${chapter.chapterId}&count=15`}
                className={buttonStyles({ variant: "outline", size: "sm", className: "mt-3 w-full" })}
              >
                Practise <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Card>
          ))}
        </div>
      )}

      {view !== "untouched" && thin.length > 0 ? (
        <Card className="mt-5 p-4">
          <p className="text-sm font-semibold">{thin.length} chapters have too little data to judge</p>
          <p className="mt-1 text-xs text-fg-muted">
            {thin
              .slice(0, 8)
              .map((chapter) => `${chapter.chapterName} (${chapter.attempts})`)
              .join(" · ")}
            {thin.length > 8 ? " …" : ""}
          </p>
        </Card>
      ) : null}
    </>
  );
}
