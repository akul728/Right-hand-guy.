import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, BarChart3, Clock, Target, TrendingUp } from "lucide-react";
import { requireOnboardedUser } from "@/lib/auth/session";
import {
  getDailySeries,
  getDifficultyBreakdown,
  getOverviewStats,
  getSubjectPerformance,
  getStreak,
  MIN_SAMPLE_FOR_VERDICT,
  verdictLabel,
} from "@/lib/analytics/stats";
import { getInsights, getPrimaryRecommendation } from "@/lib/analytics/recommendations";
import { PageHeader } from "@/components/layout/page-header";
import { Card, SectionHeading } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import { MultiLineChart, SimpleBarChart, TrendAreaChart } from "@/components/charts";
import { cn } from "@/lib/utils/cn";
import { subjectTheme } from "@/lib/config";

export const metadata: Metadata = { title: "Analytics" };
export const dynamic = "force-dynamic";

export default async function AnalyticsPage() {
  const user = await requireOnboardedUser();

  const [overview, series, subjects, difficulty, streak, recommendation, insights] = await Promise.all([
    getOverviewStats(user.id),
    getDailySeries(user.id, 14),
    getSubjectPerformance(user.id),
    getDifficultyBreakdown(user.id),
    getStreak(user.id),
    getPrimaryRecommendation(user.id),
    getInsights(user.id),
  ]);

  if (!overview.hasData) {
    return (
      <>
        <PageHeader title="Analytics" description="Everything here is computed from your own attempts." />
        <EmptyState
          icon={BarChart3}
          title="No data to analyse yet"
          description="Analytics stay empty until you have solved something — a chart of zeroes would only be misleading. Solve ten questions and come back."
          actionLabel="Start practising"
          actionHref="/practice/new"
        />
      </>
    );
  }

  const stats = [
    { label: "Questions solved", value: overview.totalQuestions, sub: `${overview.totalCorrect} correct` },
    { label: "Overall accuracy", value: `${overview.accuracy}%`, sub: `${overview.avgTimeSeconds}s average` },
    {
      label: "Study time",
      value: `${Math.floor(overview.studyMinutes / 60)}h ${overview.studyMinutes % 60}m`,
      sub: `${overview.sessions} sessions`,
    },
    { label: "Current streak", value: `${streak} ${streak === 1 ? "day" : "days"}`, sub: `${overview.mockAttempts} mocks taken` },
  ];

  return (
    <>
      <PageHeader
        title="Analytics"
        description="Computed from your own stored attempts — nothing here is estimated or demo data."
        actions={
          <Link href="/analytics/chapters" className={buttonStyles({ variant: "outline" })}>
            <Target className="h-4 w-4" /> Chapter breakdown
          </Link>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.label} className="p-4">
            <p className="text-xs text-fg-muted">{stat.label}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{stat.value}</p>
            <p className="text-xs text-fg-subtle">{stat.sub}</p>
          </Card>
        ))}
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          <Card className="p-5">
            <SectionHeading
              title="Last 14 days"
              description="Questions attempted and accuracy, day by day."
              className="mb-3"
            />
            <MultiLineChart
              data={series.map((point) => ({
                label: point.label,
                questions: point.questions,
                accuracy: point.accuracy,
              }))}
              lines={[
                { dataKey: "questions", name: "Questions", color: "var(--brand)" },
                { dataKey: "accuracy", name: "Accuracy %", color: "var(--success)" },
              ]}
            />
          </Card>

          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <SectionHeading title="By subject" className="mb-0" />
              <Link href="/analytics/subjects" className="text-sm font-medium text-brand hover:underline">
                Details
              </Link>
            </div>
            <ul className="space-y-3">
              {subjects.map((subject) => (
                <li key={subject.subjectId}>
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="flex items-center gap-2">
                      <span className={cn("h-2 w-2 rounded-full", subjectTheme(subject.code).dot)} aria-hidden />
                      <span className="font-medium">{subject.name}</span>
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
                    </span>
                    <span className="tabular-nums text-fg-muted">
                      {subject.accuracy}% · {subject.attempts} attempts
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-3">
                    <div
                      className={cn("h-full rounded-full", subjectTheme(subject.code).bar)}
                      style={{ width: `${Math.min(100, subject.accuracy)}%` }}
                    />
                  </div>
                  {subject.attempts < MIN_SAMPLE_FOR_VERDICT ? (
                    <p className="mt-1 text-[11px] text-fg-subtle">
                      Only {subject.attempts} attempts — not enough to call this yet.
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          </Card>

          {difficulty.length > 0 ? (
            <Card className="p-5">
              <SectionHeading title="Accuracy by difficulty" className="mb-3" />
              <SimpleBarChart
                data={difficulty.map((row) => ({
                  label: row.difficulty[0].toUpperCase() + row.difficulty.slice(1),
                  accuracy: row.accuracy,
                }))}
                dataKey="accuracy"
                name="Accuracy"
                unit="%"
                colors={["var(--success)", "var(--warning)", "var(--danger)"]}
                height={200}
              />
              <p className="mt-2 text-xs text-fg-subtle">
                Based on {difficulty.reduce((sum, row) => sum + row.attempts, 0)} attempts.
              </p>
            </Card>
          ) : null}
        </div>

        <div className="space-y-5">
          <Card className="border-brand/40 bg-brand-soft p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-brand">What should I do next?</p>
            <p className="mt-2 text-sm font-semibold">{recommendation.title}</p>
            <p className="mt-1 text-xs leading-relaxed text-fg-muted">{recommendation.reason}</p>
            <Link href={recommendation.href} className={buttonStyles({ className: "mt-3 w-full" })}>
              {recommendation.actionLabel} <ArrowRight className="h-4 w-4" />
            </Link>
          </Card>

          <Card className="p-5">
            <SectionHeading title="Study minutes" className="mb-3" />
            <TrendAreaChart
              data={series.map((point) => ({ label: point.label, minutes: point.studyMinutes }))}
              dataKey="minutes"
              name="Minutes"
              unit=" min"
              height={160}
              color="var(--info)"
            />
            <Link
              href="/analytics/study"
              className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline"
            >
              <Clock className="h-3.5 w-3.5" aria-hidden /> Study time analysis
            </Link>
          </Card>

          {insights.length > 0 ? (
            <Card className="p-5">
              <SectionHeading title="What the data says" className="mb-3" />
              <ul className="space-y-3">
                {insights.map((insight) => (
                  <li key={insight.id} className="rounded-xl border border-line p-3">
                    <p className="text-sm font-medium">{insight.title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-fg-muted">{insight.reason}</p>
                    <Link
                      href={insight.href}
                      className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline"
                    >
                      {insight.actionLabel} <ArrowRight className="h-3 w-3" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          <Card className="p-5">
            <SectionHeading title="Go deeper" className="mb-3" />
            <div className="space-y-1.5">
              {[
                { href: "/analytics/subjects", label: "Subject performance", icon: TrendingUp },
                { href: "/analytics/chapters", label: "Chapter strength & weakness", icon: Target },
                { href: "/analytics/mistakes", label: "Mistake patterns", icon: BarChart3 },
                { href: "/analytics/study", label: "Where your time goes", icon: Clock },
              ].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex items-center gap-2 rounded-xl border border-line p-3 text-sm transition-colors hover:bg-surface-2"
                >
                  <item.icon className="h-4 w-4 text-fg-subtle" aria-hidden /> {item.label}
                </Link>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
