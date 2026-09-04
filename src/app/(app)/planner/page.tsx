import Link from "next/link";
import type { Metadata } from "next";
import { CalendarClock, CalendarDays, Clock, Hourglass, ListChecks, Sparkles, TrendingUp } from "lucide-react";
import { requireOnboardedUser } from "@/lib/auth/session";
import { getPlannerOverview, getStudyLog, getTasks, getTimetable } from "@/lib/queries/planner";
import { getHabitBoard } from "@/lib/queries/planner";
import { PageHeader } from "@/components/layout/page-header";
import { Card, SectionHeading } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import { cn } from "@/lib/utils/cn";
import { formatDate, minutesToTimeLabel, relativeTime } from "@/lib/utils/format";

export const metadata: Metadata = { title: "Planner" };
export const dynamic = "force-dynamic";

const DAY_LONG = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export default async function PlannerPage() {
  const user = await requireOnboardedUser();
  const todayIndex = (new Date().getDay() + 6) % 7;

  const [overview, tasks, timetable, habits, studyLog] = await Promise.all([
    getPlannerOverview(user.id),
    getTasks(user.id, "open"),
    getTimetable(user.id),
    getHabitBoard(user.id, 7),
    getStudyLog(user.id, 7),
  ]);

  const todayBlocks = timetable.filter((block) => block.dayOfWeek === todayIndex);
  const nowMinutes = new Date().getHours() * 60 + new Date().getMinutes();
  const currentBlock = todayBlocks.find((block) => block.startMinute <= nowMinutes && block.endMinute > nowMinutes);
  const nextBlock = todayBlocks.find((block) => block.startMinute > nowMinutes);
  const today = new Date().toISOString().slice(0, 10);

  const tiles = [
    { href: "/planner/tasks", icon: ListChecks, title: "To-do", meta: `${overview.taskCounts.open} open` },
    { href: "/planner/timetable", icon: CalendarClock, title: "Timetable", meta: `${timetable.length} blocks` },
    { href: "/planner/habits", icon: TrendingUp, title: "Habits", meta: `${habits.habits.length} tracked` },
    { href: "/planner/exams", icon: Hourglass, title: "Exam countdown", meta: `${overview.upcomingExams.length} upcoming` },
    { href: "/planner/study-plan", icon: Sparkles, title: "Study plan", meta: "Generate" },
    { href: "/tools/pomodoro", icon: Clock, title: "Focus timer", meta: `${overview.weekMinutes} min this week` },
  ];

  return (
    <>
      <PageHeader
        title="Planner"
        description="What you are doing today, this week, and how long until it counts."
        actions={
          <Link href="/planner/tasks?new=1" className={buttonStyles({ variant: "primary" })}>
            <ListChecks className="h-4 w-4" /> Add task
          </Link>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          <Card>
            <div className="flex items-center justify-between p-5 pb-3">
              <SectionHeading title={`Today · ${DAY_LONG[todayIndex]}`} className="mb-0" />
              <Link href="/planner/timetable" className="text-sm font-medium text-brand hover:underline">
                Edit timetable
              </Link>
            </div>
            {todayBlocks.length === 0 ? (
              <div className="p-5 pt-0">
                <EmptyState
                  compact
                  icon={CalendarClock}
                  title="Nothing scheduled today"
                  description="Block out even two hours — a vague plan is the easiest one to skip."
                  actionLabel="Build your timetable"
                  actionHref="/planner/timetable"
                />
              </div>
            ) : (
              <ul className="border-t border-line">
                {todayBlocks.map((block) => {
                  const isNow = currentBlock?.id === block.id;
                  const isPast = block.endMinute <= nowMinutes;
                  return (
                    <li
                      key={block.id}
                      className={cn(
                        "flex items-center gap-3 border-b border-line px-5 py-3 last:border-0",
                        isNow && "bg-brand-soft",
                        isPast && "opacity-55",
                      )}
                    >
                      <span className="w-24 shrink-0 text-xs tabular-nums text-fg-muted">
                        {minutesToTimeLabel(block.startMinute)}–{minutesToTimeLabel(block.endMinute)}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-sm font-medium">
                        {block.label ?? block.subjectName ?? block.kind}
                        {block.task ? <span className="ml-2 font-normal text-fg-muted">{block.task}</span> : null}
                      </span>
                      {isNow ? <Badge tone="brand">Now</Badge> : null}
                      <Badge tone="neutral" className="capitalize">
                        {block.kind}
                      </Badge>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card>
            <div className="flex items-center justify-between p-5 pb-3">
              <SectionHeading title="Open tasks" className="mb-0" />
              <Link href="/planner/tasks" className="text-sm font-medium text-brand hover:underline">
                All tasks
              </Link>
            </div>
            {tasks.length === 0 ? (
              <div className="p-5 pt-0">
                <EmptyState
                  compact
                  icon={ListChecks}
                  title="No open tasks"
                  description="Either you are on top of everything, or it is time to plan the next block of work."
                  actionLabel="Add a task"
                  actionHref="/planner/tasks?new=1"
                />
              </div>
            ) : (
              <ul className="border-t border-line">
                {tasks.slice(0, 6).map((task) => (
                  <li key={task.id} className="flex items-center gap-3 border-b border-line px-5 py-3 last:border-0">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{task.title}</span>
                      <span className="text-xs text-fg-muted">
                        {task.subjectName ? `${task.subjectName} · ` : ""}
                        {task.dueDate ? formatDate(task.dueDate) : "No due date"} · {task.estimatedMinutes} min
                      </span>
                    </span>
                    {task.dueDate && task.dueDate < today ? <Badge tone="danger">Overdue</Badge> : null}
                    {task.priority === "high" ? <Badge tone="warning">High</Badge> : null}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="p-5">
            <SectionHeading title="This week" className="mb-3" />
            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-fg-muted">Study time logged</dt>
                <dd className="font-semibold tabular-nums">
                  {Math.floor(overview.weekMinutes / 60)}h {overview.weekMinutes % 60}m
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-fg-muted">Sessions</dt>
                <dd className="font-semibold tabular-nums">{overview.weekSessions}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-fg-muted">Tasks completed</dt>
                <dd className="font-semibold tabular-nums">{overview.taskCounts.done}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-fg-muted">Overdue</dt>
                <dd className={cn("font-semibold tabular-nums", overview.taskCounts.overdue > 0 && "text-danger")}>
                  {overview.taskCounts.overdue}
                </dd>
              </div>
            </dl>
          </Card>

          {overview.upcomingExams.length > 0 ? (
            <Card className="p-5">
              <SectionHeading title="Countdown" className="mb-3" />
              <ul className="space-y-2.5">
                {overview.upcomingExams.map((exam) => {
                  const days = Math.ceil((new Date(exam.examDate).getTime() - Date.now()) / 86_400_000);
                  return (
                    <li key={exam.id} className="flex items-center justify-between gap-2">
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">{exam.name}</span>
                        <span className="text-xs text-fg-muted">{formatDate(exam.examDate, true)}</span>
                      </span>
                      <span className="shrink-0 text-lg font-semibold tabular-nums text-brand">{days}d</span>
                    </li>
                  );
                })}
              </ul>
            </Card>
          ) : null}

          <div className="grid grid-cols-2 gap-3">
            {tiles.map((tile) => (
              <Link
                key={tile.href}
                href={tile.href}
                className="rounded-xl border border-line bg-surface p-3.5 transition-colors hover:border-line-strong hover:bg-surface-2"
              >
                <tile.icon className="h-4 w-4 text-brand" aria-hidden />
                <p className="mt-2 text-sm font-medium">{tile.title}</p>
                <p className="text-xs text-fg-subtle">{tile.meta}</p>
              </Link>
            ))}
          </div>

          {studyLog.length > 0 ? (
            <Card className="p-5">
              <SectionHeading title="Recent study sessions" className="mb-3" />
              <ul className="space-y-2 text-sm">
                {studyLog.slice(0, 5).map((session) => (
                  <li key={session.id} className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate">
                      {session.topic ?? session.subjectName ?? session.type}
                      <span className="ml-1.5 text-xs capitalize text-fg-subtle">{session.type}</span>
                    </span>
                    <span className="shrink-0 text-xs text-fg-muted">
                      {session.minutes}m · {relativeTime(session.startedAt)}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          {nextBlock ? (
            <Card className="p-4">
              <p className="text-xs text-fg-muted">
                Next up at {minutesToTimeLabel(nextBlock.startMinute)}:{" "}
                <span className="font-medium text-fg">{nextBlock.label ?? nextBlock.subjectName ?? nextBlock.kind}</span>
              </p>
            </Card>
          ) : null}
        </div>
      </div>
    </>
  );
}
