import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, BarChart3 } from "lucide-react";
import { requireOnboardedUser } from "@/lib/auth/session";
import {
  getChapterPerformance,
  getSubjectPerformance,
  MIN_SAMPLE_FOR_VERDICT,
  verdictLabel,
} from "@/lib/analytics/stats";
import { PageHeader } from "@/components/layout/page-header";
import { Card, SectionHeading } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import { SimpleBarChart } from "@/components/charts";
import { cn } from "@/lib/utils/cn";
import { subjectTheme } from "@/lib/config";
import { relativeTime } from "@/lib/utils/format";

export const metadata: Metadata = { title: "Subject analytics" };
export const dynamic = "force-dynamic";

export default async function SubjectAnalyticsPage() {
  const user = await requireOnboardedUser();
  const [subjects, chapters] = await Promise.all([getSubjectPerformance(user.id), getChapterPerformance(user.id)]);

  const rated = subjects.filter((subject) => subject.attempts > 0);

  if (rated.length === 0) {
    return (
      <>
        <PageHeader
          eyebrow="Analytics"
          title="Subject performance"
          backHref="/analytics"
          backLabel="Analytics"
        />
        <EmptyState
          icon={BarChart3}
          title="Nothing to compare yet"
          description="Attempt questions in at least one subject and this page fills in automatically."
          actionLabel="Practise now"
          actionHref="/practice/new"
        />
      </>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="Analytics"
        title="Subject performance"
        description="Accuracy, speed and trend for each subject, with the sample size behind every number."
        backHref="/analytics"
        backLabel="Analytics"
      />

      <Card className="mb-5 p-5">
        <SectionHeading title="Accuracy by subject" className="mb-3" />
        <SimpleBarChart
          data={rated.map((subject) => ({ label: subject.name, accuracy: subject.accuracy }))}
          dataKey="accuracy"
          name="Accuracy"
          unit="%"
          layout="vertical"
          height={Math.max(160, rated.length * 56)}
          colors={["var(--brand)"]}
        />
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        {rated.map((subject) => {
          const subjectChapters = chapters
            .filter((chapter) => chapter.subjectCode === subject.code && chapter.attempts > 0)
            .sort((a, b) => a.accuracy - b.accuracy);
          const weakest = subjectChapters.slice(0, 3);
          const strongest = [...subjectChapters].reverse().slice(0, 3);

          return (
            <Card key={subject.subjectId} className="p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="flex items-center gap-2 text-sm font-semibold">
                    <span className={cn("h-2.5 w-2.5 rounded-full", subjectTheme(subject.code).dot)} aria-hidden />
                    {subject.name}
                  </p>
                  <p className="mt-1 text-xs text-fg-muted">
                    {subject.attempts} attempts · {subject.correct} correct · {Math.round(subject.avgTimeSeconds)}s
                    average
                  </p>
                </div>
                <Badge
                  tone={
                    subject.verdict === "strong"
                      ? "success"
                      : subject.verdict === "weak"
                        ? "danger"
                        : subject.verdict === "average"
                          ? "warning"
                          : "neutral"
                  }
                >
                  {verdictLabel[subject.verdict]}
                </Badge>
              </div>

              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-semibold tabular-nums">{subject.accuracy}%</span>
                {subject.trend !== null ? (
                  <span
                    className={cn(
                      "text-xs font-medium",
                      subject.trend > 0 ? "text-success" : subject.trend < 0 ? "text-danger" : "text-fg-muted",
                    )}
                  >
                    {subject.trend > 0 ? "+" : ""}
                    {subject.trend}% vs earlier
                  </span>
                ) : null}
              </div>

              {subject.attempts < MIN_SAMPLE_FOR_VERDICT ? (
                <p className="mt-2 rounded-lg bg-surface-2 p-2.5 text-xs text-fg-muted">
                  Fewer than {MIN_SAMPLE_FOR_VERDICT} attempts — treat this as a first impression, not a verdict.
                </p>
              ) : null}

              {weakest.length > 0 ? (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-fg-subtle">Weakest chapters</p>
                    <ul className="mt-1.5 space-y-1">
                      {weakest.map((chapter) => (
                        <li key={chapter.chapterId} className="flex justify-between gap-2 text-xs">
                          <span className="truncate text-fg-muted">{chapter.chapterName}</span>
                          <span className="shrink-0 font-medium tabular-nums">{Math.round(chapter.accuracy)}%</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-fg-subtle">Strongest</p>
                    <ul className="mt-1.5 space-y-1">
                      {strongest.map((chapter) => (
                        <li key={chapter.chapterId} className="flex justify-between gap-2 text-xs">
                          <span className="truncate text-fg-muted">{chapter.chapterName}</span>
                          <span className="shrink-0 font-medium tabular-nums">{Math.round(chapter.accuracy)}%</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ) : null}

              <div className="mt-4 flex items-center justify-between gap-2">
                <span className="text-xs text-fg-subtle">
                  {subjectChapters[0]?.lastPracticedAt
                    ? `Last practised ${relativeTime(subjectChapters[0].lastPracticedAt)}`
                    : ""}
                </span>
                <Link
                  href={`/practice/new?subject=${subject.code}&count=15`}
                  className={buttonStyles({ variant: "outline", size: "sm" })}
                >
                  Practise {subject.name} <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </Card>
          );
        })}
      </div>
    </>
  );
}
