"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CalendarClock, Check, Clock3, Plus } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/states";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { toggleTask } from "@/lib/actions/tasks";
import { cn } from "@/lib/utils/cn";
import { subjectTheme } from "@/lib/config";

export type DashboardTask = {
  id: string;
  title: string;
  status: string;
  priority: string;
  estimatedMinutes: number;
  subjectCode: string | null;
  subjectName: string | null;
  chapterName: string | null;
  actionHref: string | null;
  dueDate: string | null;
};

const priorityTone: Record<string, string> = {
  high: "text-danger",
  medium: "text-warning",
  low: "text-fg-subtle",
};

export function TodayPlan({ tasks }: { tasks: DashboardTask[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, setPending] = React.useState<string | null>(null);
  const [optimistic, setOptimistic] = React.useState<Record<string, boolean>>({});

  const onToggle = async (task: DashboardTask) => {
    const next = !(optimistic[task.id] ?? task.status === "done");
    setOptimistic((prev) => ({ ...prev, [task.id]: next }));
    setPending(task.id);
    const result = await toggleTask(task.id, next);
    setPending(null);
    if (!result.ok) {
      setOptimistic((prev) => ({ ...prev, [task.id]: !next }));
      toast({ title: result.error, tone: "error" });
      return;
    }
    if (next) toast({ title: "Task completed", description: "Nice — your dashboard just updated." });
    router.refresh();
  };

  if (tasks.length === 0) {
    return (
      <Card className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold">Today&apos;s plan</h2>
          <Link href="/planner/tasks" className="text-sm font-medium text-brand hover:underline">
            Open planner
          </Link>
        </div>
        <EmptyState
          compact
          icon={CalendarClock}
          title="No tasks scheduled for today"
          description="Add what you intend to study and it will show up here every morning."
          action={
            <Link href="/planner/tasks">
              <Button size="sm">
                <Plus className="h-4 w-4" /> Create a task
              </Button>
            </Link>
          }
        />
      </Card>
    );
  }

  const done = tasks.filter((t) => optimistic[t.id] ?? t.status === "done").length;

  return (
    <Card className="p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Today&apos;s plan</h2>
          <p className="text-xs text-fg-muted">
            {done} of {tasks.length} done
          </p>
        </div>
        <Link href="/planner/tasks" className="text-sm font-medium text-brand hover:underline">
          Open planner
        </Link>
      </div>

      <ul className="space-y-2">
        {tasks.map((task) => {
          const isDone = optimistic[task.id] ?? task.status === "done";
          const theme = subjectTheme(task.subjectCode);
          return (
            <li
              key={task.id}
              className={cn(
                "group flex items-center gap-3 rounded-xl border border-line bg-surface-2/60 p-3 transition-colors",
                isDone && "opacity-60",
                pending === task.id && "animate-pulse",
              )}
            >
              <Checkbox
                checked={isDone}
                onChange={() => void onToggle(task)}
                aria-label={`Mark "${task.title}" as ${isDone ? "not done" : "done"}`}
              />
              <div className="min-w-0 flex-1">
                <p className={cn("truncate text-sm font-medium text-fg", isDone && "line-through")}>{task.title}</p>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-fg-subtle">
                  {task.subjectName ? (
                    <span className={cn("inline-flex items-center gap-1 font-medium", theme.text)}>
                      <span className={cn("h-1.5 w-1.5 rounded-full", theme.dot)} />
                      {task.subjectName}
                    </span>
                  ) : null}
                  {task.chapterName ? <span className="truncate">{task.chapterName}</span> : null}
                  <span className="inline-flex items-center gap-1">
                    <Clock3 className="h-3 w-3" aria-hidden /> {task.estimatedMinutes} min
                  </span>
                  <span className={cn("font-medium capitalize", priorityTone[task.priority])}>{task.priority}</span>
                </div>
              </div>
              {task.actionHref && !isDone ? (
                <Link href={task.actionHref} aria-label={`Start ${task.title}`}>
                  <Button size="icon-sm" variant="ghost" className="opacity-70 group-hover:opacity-100">
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              ) : isDone ? (
                <Badge tone="success" className="hidden sm:inline-flex">
                  <Check className="h-3 w-3" /> Done
                </Badge>
              ) : null}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
