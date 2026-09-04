import Link from "next/link";
import type { Metadata } from "next";
import {
  ArrowRight,
  BookMarked,
  Bug,
  ClipboardList,
  Flame,
  ListChecks,
  Notebook,
  Repeat,
  Sparkles,
  Target,
  Timer,
  TrendingUp,
} from "lucide-react";
import { requireOnboardedUser } from "@/lib/auth/session";
import { getDashboardData } from "@/lib/queries/dashboard";
import { Card, SectionHeading } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { ProgressRing } from "@/components/ui/progress";
import { EmptyState } from "@/components/ui/states";
import { TodayPlan } from "@/components/dashboard/today-plan";
import { ExamCountdown } from "@/components/dashboard/exam-countdown";
import { ToolGrid } from "@/components/dashboard/tool-grid";
import { TrendAreaChart } from "@/components/charts";
import { toolCards } from "@/lib/navigation";
import { subjectTheme } from "@/lib/config";
import { cn } from "@/lib/utils/cn";
import { formatMinutes, relativeTime } from "@/lib/utils/format";

export const metadata: Metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  if (hour < 21) return "Good evening";
  return "Studying late";
}

const quickActions = [
  { href: "/practice/questions", label: "Solve PYQs", icon: BookMarked },
  { href: "/practice/quiz", label: "Quick quiz", icon: Sparkles },
  { href: "/tools/pomodoro", label: "Pomodoro", icon: Timer },
  { href: "/planner/tasks?new=1", label: "Create task", icon: ListChecks },
  { href: "/practice/new?mode=mistake&count=10", label: "Revise mistakes", icon: Bug },
  { href: "/practice/mock", label: "Mock test", icon: ClipboardList },
];

export default async function DashboardPage() {
  const user = await requireOnboardedUser();
  const data = await getDashboardData(user.id);
  const { todayStats, overview, profile } = data;

  const firstName = (profile?.name ?? user.name).split(" ")[0];
  const dailyGoalMinutes = profile?.dailyStudyMinutes ?? 180;
  const goalProgress = Math.min(100, Math.round((todayStats.studyMinutes / dailyGoalMinutes) * 100));

  const stats = [
    { label: "Questions today", value: todayStats.questionsSolved, sub: `${overview.totalQuestions} total` },
    {
      label: "Accuracy today",
      value: todayStats.questionsSolved > 0 ? `${todayStats.accuracy}%` : "—",
      sub: overview.totalQuestions > 0 ? `${overview.accuracy}% overall` : "No attempts yet",
    },
    { label: "Study time", value: formatMinutes(todayStats.studyMinutes), sub: `Goal ${formatMinutes(dailyGoalMinutes)}` },
    {
      label: "Tasks",
      value: `${todayStats.tasksCompleted}/${todayStats.tasksTotal}`,
      sub: todayStats.tasksTotal === 0 ? "Nothing scheduled" : "Due today",
    },
    { label: "Streak", value: `${todayStats.streak}d`, sub: todayStats.streak > 0 ? "Keep it steady" : "Start today" },
  ];

  return (
    <div className="space-y-7">
      {/* Greeting ------------------------------------------------------- */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-brand">
            JEE preparation · Day {data.prepDay}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            {greeting()}, {firstName}
          </h1>
          <p className="mt-1.5 text-sm text-fg-muted">
            {data.dueRevisionCount > 0
              ? `${data.dueRevisionCount} revision ${data.dueRevisionCount === 1 ? "item is" : "items are"} due today.`
              : "Here's where your preparation stands right now."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/practice/new" className={buttonStyles({ size: "md" })}>
            <Target className="h-4 w-4" /> Start practice
          </Link>
          <Link href="/analytics" className={buttonStyles({ variant: "outline", size: "md" })}>
            <TrendingUp className="h-4 w-4" /> Analytics
          </Link>
        </div>
      </div>

      {/* Today's progress ---------------------------------------------- */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {stats.map((stat) => (
          <Card key={stat.label} className="p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-fg-subtle">{stat.label}</p>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums">{stat.value}</p>
            <p className="mt-0.5 text-xs text-fg-muted">{stat.sub}</p>
          </Card>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          {/* Recommendation --------------------------------------------- */}
          <Card className="relative overflow-hidden p-5">
            <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-brand/10 blur-2xl" />
            <div className="relative flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <Badge tone="brand">
                  <Sparkles className="h-3 w-3" /> Recommended next
                </Badge>
                <h2 className="mt-2.5 text-lg font-semibold tracking-tight">{data.recommendation.title}</h2>
                <p className="mt-1.5 max-w-xl text-sm text-fg-muted">{data.recommendation.reason}</p>
                <Link href={data.recommendation.href} className={buttonStyles({ className: "mt-4" })}>
                  {data.recommendation.actionLabel}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
              <ProgressRing value={goalProgress} size={96}>
                <span className="text-lg font-semibold tabular-nums">{goalProgress}%</span>
                <span className="text-[10px] uppercase tracking-wide text-fg-subtle">of goal</span>
              </ProgressRing>
            </div>
          </Card>

          {/* Today's plan ----------------------------------------------- */}
          <TodayPlan tasks={data.todayTasks} />

          {/* Recent performance ----------------------------------------- */}
          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold">Recent performance</h2>
                <p className="text-xs text-fg-muted">Questions solved over the last 14 days</p>
              </div>
              <Link href="/analytics" className="text-sm font-medium text-brand hover:underline">
                Full analytics
              </Link>
            </div>
            {overview.hasData ? (
              <TrendAreaChart data={data.series} dataKey="questions" name="Questions" height={200} />
            ) : (
              <EmptyState
                compact
                icon={TrendingUp}
                title="Your analytics will appear here as you practise"
                description="Attempt a few questions and this chart will start tracking accuracy, volume and study time."
                actionLabel="Start your first practice session"
                actionHref="/practice/new"
              />
            )}
          </Card>

          {/* Insights ---------------------------------------------------- */}
          {data.insights.length > 0 ? (
            <div>
              <SectionHeading title="What your data says" description="Generated from your stored attempts." />
              <div className="grid gap-3 sm:grid-cols-2">
                {data.insights.map((insight) => (
                  <Card key={insight.id} className="flex flex-col p-4">
                    <p className="text-sm font-semibold text-fg">{insight.title}</p>
                    <p className="mt-1 flex-1 text-xs leading-relaxed text-fg-muted">{insight.reason}</p>
                    <Link
                      href={insight.href}
                      className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
                    >
                      {insight.actionLabel} <ArrowRight className="h-3 w-3" />
                    </Link>
                  </Card>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        {/* Right rail ----------------------------------------------------- */}
        <div className="space-y-5">
          {data.nextExam ? (
            <ExamCountdown
              name={data.nextExam.name}
              date={new Date(data.nextExam.examDate).toISOString()}
              target={data.nextExam.target}
            />
          ) : (
            <Card className="p-5">
              <EmptyState
                compact
                icon={Flame}
                title="No exam added yet"
                description="Add your exam date to unlock the countdown and date-aware planning."
                actionLabel="Add exam"
                actionHref="/planner/exams"
              />
            </Card>
          )}

          {/* Quick actions */}
          <Card className="p-5">
            <h2 className="mb-3 text-base font-semibold">Quick actions</h2>
            <div className="grid grid-cols-2 gap-2">
              {quickActions.map((action) => (
                <Link
                  key={action.href}
                  href={action.href}
                  className="flex items-center gap-2 rounded-xl border border-line bg-surface-2/60 px-3 py-2.5 text-xs font-medium text-fg transition-colors hover:border-line-strong hover:bg-surface-3"
                >
                  <action.icon className="h-4 w-4 shrink-0 text-brand" aria-hidden />
                  <span className="truncate">{action.label}</span>
                </Link>
              ))}
            </div>
          </Card>

          {/* Weak areas */}
          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold">Weak areas</h2>
              <Link href="/analytics/chapters" className="text-sm font-medium text-brand hover:underline">
                All chapters
              </Link>
            </div>
            {data.weakAreas.length === 0 ? (
              <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-fg-subtle">
                {overview.totalQuestions === 0
                  ? "Practise a few chapters and weak areas will surface here."
                  : "No chapter is flagged weak yet — keep the sample size growing."}
              </p>
            ) : (
              <ul className="space-y-2.5">
                {data.weakAreas.map((chapter) => {
                  const theme = subjectTheme(chapter.subjectCode);
                  return (
                    <li key={chapter.chapterId}>
                      <Link
                        href={`/practice/new?chapter=${chapter.chapterId}&count=10`}
                        className="block rounded-xl border border-line p-3 transition-colors hover:border-line-strong hover:bg-surface-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-medium">{chapter.chapterName}</span>
                          <span className={cn("text-sm font-semibold tabular-nums", theme.text)}>
                            {chapter.accuracy}%
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-3">
                          <div className={cn("h-full rounded-full", theme.bar)} style={{ width: `${chapter.accuracy}%` }} />
                        </div>
                        <p className="mt-1.5 text-xs text-fg-subtle">
                          {chapter.subjectName} · {chapter.attempts} attempts
                        </p>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          {/* Continue studying */}
          <Card className="p-5">
            <h2 className="mb-3 text-base font-semibold">Continue studying</h2>
            {data.recentSessions.length === 0 && !data.recentNote ? (
              <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-fg-subtle">
                Nothing here yet — your recent sessions and notes will appear for one-tap resume.
              </p>
            ) : (
              <ul className="space-y-2">
                {data.recentSessions.map((session) => (
                  <li key={session.id}>
                    <Link
                      href={
                        session.status === "in_progress"
                          ? `/practice/session/${session.id}`
                          : `/practice/session/${session.id}/results`
                      }
                      className="flex items-center gap-3 rounded-xl border border-line p-3 transition-colors hover:border-line-strong hover:bg-surface-2"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand">
                        <Target className="h-4 w-4" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">
                          {session.subjectName ?? "Mixed"} {session.chapterName ? `· ${session.chapterName}` : ""}
                        </span>
                        <span className="block text-xs text-fg-subtle">
                          {session.status === "in_progress"
                            ? "In progress — resume"
                            : `${Math.round(session.accuracy)}% · ${session.questionCount} questions`}{" "}
                          · {relativeTime(session.startedAt)}
                        </span>
                      </span>
                      {session.status === "in_progress" ? <Badge tone="warning">Resume</Badge> : null}
                    </Link>
                  </li>
                ))}
                {data.recentNote ? (
                  <li>
                    <Link
                      href={`/learn/notes?note=${data.recentNote.id}`}
                      className="flex items-center gap-3 rounded-xl border border-line p-3 transition-colors hover:border-line-strong hover:bg-surface-2"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-3 text-fg-muted">
                        <Notebook className="h-4 w-4" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{data.recentNote.title}</span>
                        <span className="block text-xs text-fg-subtle">
                          Note · edited {relativeTime(data.recentNote.updatedAt)}
                        </span>
                      </span>
                    </Link>
                  </li>
                ) : null}
              </ul>
            )}
          </Card>

          {data.flashcardsDue > 0 ? (
            <Card className="flex items-center gap-3 p-4">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
                <Repeat className="h-5 w-5" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{data.flashcardsDue} flashcards due</p>
                <p className="text-xs text-fg-muted">Five minutes of recall keeps them from slipping.</p>
              </div>
              <Link href="/learn/flashcards?mode=review">
                <Button size="sm" variant="soft">
                  Review
                </Button>
              </Link>
            </Card>
          ) : null}
        </div>
      </div>

      {/* Tools ------------------------------------------------------------ */}
      <div>
        <SectionHeading
          title="Your toolkit"
          description="Every card opens a working tool wired to your data."
          action={
            <Link href="/tools" className="text-sm font-medium text-brand hover:underline">
              See all tools
            </Link>
          }
        />
        <ToolGrid tools={toolCards.slice(0, 8)} />
      </div>
    </div>
  );
}
