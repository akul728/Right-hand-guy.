import Link from "next/link";
import type { Metadata } from "next";
import { Clock } from "lucide-react";
import { requireOnboardedUser } from "@/lib/auth/session";
import { getDailySeries, getStudyTimeBySubject, getOverviewStats } from "@/lib/analytics/stats";
import { getStudyLog } from "@/lib/queries/planner";
import { PageHeader } from "@/components/layout/page-header";
import { Card, SectionHeading } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import { DonutChart, TrendAreaChart } from "@/components/charts";
import { subjectTheme } from "@/lib/config";
import { formatDateTime } from "@/lib/utils/format";

export const metadata: Metadata = { title: "Study time" };
export const dynamic = "force-dynamic";

const PALETTE = ["var(--brand)", "var(--success)", "var(--warning)", "var(--info)", "var(--danger)", "#a855f7"];

export default async function StudyTimePage() {
  const user = await requireOnboardedUser();
  const [series, bySubject, overview, log] = await Promise.all([
    getDailySeries(user.id, 30),
    getStudyTimeBySubject(user.id, 30),
    getOverviewStats(user.id),
    getStudyLog(user.id, 14),
  ]);

  const totalMinutes = bySubject.reduce((sum, row) => sum + row.minutes, 0);

  if (overview.studyMinutes === 0) {
    return (
      <>
        <PageHeader eyebrow="Analytics" title="Study time" backHref="/analytics" backLabel="Analytics" />
        <EmptyState
          icon={Clock}
          title="No study time logged"
          description="Practice sessions over a minute log themselves. For reading or theory, use the pomodoro or stopwatch."
          actionLabel="Open the focus timer"
          actionHref="/tools/pomodoro"
        />
      </>
    );
  }

  const activeDays = series.filter((point) => point.studyMinutes > 0).length;
  const avgPerActiveDay = activeDays > 0 ? Math.round(series.reduce((sum, p) => sum + p.studyMinutes, 0) / activeDays) : 0;
  const bestDay = [...series].sort((a, b) => b.studyMinutes - a.studyMinutes)[0];

  return (
    <>
      <PageHeader
        eyebrow="Analytics"
        title="Study time"
        description="Where the hours actually went — logged by timers and practice sessions, not self-reported."
        backHref="/analytics"
        backLabel="Analytics"
        actions={
          <Link href="/tools/pomodoro" className={buttonStyles({ variant: "outline" })}>
            <Clock className="h-4 w-4" /> Focus timer
          </Link>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-xs text-fg-muted">Logged in 30 days</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">
            {Math.floor(totalMinutes / 60)}h {totalMinutes % 60}m
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-fg-muted">Average on active days</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{avgPerActiveDay} min</p>
          <p className="text-xs text-fg-subtle">{activeDays} active days</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-fg-muted">Best day</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{bestDay?.studyMinutes ?? 0} min</p>
          <p className="text-xs text-fg-subtle">{bestDay?.label}</p>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_340px]">
        <Card className="p-5">
          <SectionHeading title="Daily study minutes" description="Last 30 days." className="mb-3" />
          <TrendAreaChart
            data={series.map((point) => ({ label: point.label, minutes: point.studyMinutes }))}
            dataKey="minutes"
            name="Minutes"
            unit=" min"
            height={240}
            color="var(--info)"
          />
          {avgPerActiveDay > 480 ? (
            <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
              You are averaging over eight hours on the days you study. That is not sustainable for long — consistency
              across the week beats occasional marathons.
            </p>
          ) : null}
        </Card>

        <div className="space-y-5">
          <Card className="p-5">
            <SectionHeading title="By subject" className="mb-3" />
            {bySubject.length === 0 ? (
              <p className="text-sm text-fg-muted">No subject was attached to your sessions.</p>
            ) : (
              <>
                <DonutChart
                  data={bySubject.map((row, index) => ({
                    label: row.subject,
                    value: row.minutes,
                    color: PALETTE[index % PALETTE.length],
                  }))}
                  height={220}
                />
                <ul className="mt-3 space-y-1.5 text-sm">
                  {bySubject.map((row) => (
                    <li key={row.subject} className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2">
                        <span className={`h-2 w-2 rounded-full ${subjectTheme(row.code).dot}`} aria-hidden />
                        {row.subject}
                      </span>
                      <span className="tabular-nums text-fg-muted">
                        {Math.floor(row.minutes / 60)}h {row.minutes % 60}m
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Card>

          <Card className="p-5">
            <SectionHeading title="Recent sessions" className="mb-3" />
            {log.length === 0 ? (
              <p className="text-sm text-fg-muted">Nothing in the last fortnight.</p>
            ) : (
              <ul className="space-y-2">
                {log.slice(0, 8).map((session) => (
                  <li key={session.id} className="flex items-start justify-between gap-2 text-sm">
                    <span className="min-w-0">
                      <span className="block truncate">{session.topic ?? session.subjectName ?? "Study"}</span>
                      <span className="text-xs text-fg-subtle">{formatDateTime(session.startedAt)}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      <Badge tone="neutral" className="capitalize">
                        {session.type}
                      </Badge>
                      <span className="tabular-nums text-fg-muted">{session.minutes}m</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
