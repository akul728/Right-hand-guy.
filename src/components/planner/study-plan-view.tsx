"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CalendarPlus, Coffee } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { addPlanToTasks } from "@/lib/actions/planner";
import { cn } from "@/lib/utils/cn";

type PlanTask = {
  title: string;
  kind: string;
  minutes: number;
  href: string;
  subject?: string | null;
  reason: string;
};

type PlanDay = { date: string; label: string; availableMinutes: number; tasks: PlanTask[] };

const KIND_TONE: Record<string, "brand" | "success" | "warning" | "neutral" | "info"> = {
  practice: "brand",
  revision: "info",
  mock: "warning",
  learn: "success",
  rest: "neutral",
};

export function StudyPlanView({ days, horizon }: { days: PlanDay[]; horizon: number }) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, setPending] = React.useState(false);

  const items = days.flatMap((day) =>
    day.tasks
      .filter((task) => task.kind !== "rest")
      .map((task) => ({ title: task.title, kind: task.kind, minutes: task.minutes, href: task.href, date: day.date })),
  );

  const addAll = async () => {
    setPending(true);
    const result = await addPlanToTasks(items);
    setPending(false);
    if (!result.ok) toast({ title: result.error, tone: "error" });
    else {
      toast({ title: result.message ?? "Added", tone: "success" });
      router.push("/planner/tasks");
    }
  };

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex gap-1.5">
          {[7, 14, 30].map((value) => (
            <Link
              key={value}
              href={`/planner/study-plan?days=${value}`}
              className={cn(
                "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                horizon === value
                  ? "border-brand bg-brand text-white"
                  : "border-line bg-surface text-fg-muted hover:text-fg",
              )}
            >
              {value} days
            </Link>
          ))}
        </div>
        <Button className="ml-auto" onClick={() => void addAll()} loading={pending} disabled={items.length === 0}>
          <CalendarPlus className="h-4 w-4" /> Add {items.length} tasks to my to-do
        </Button>
      </div>

      <div className="space-y-3">
        {days.map((day) => (
          <Card key={day.date} className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold">
                {day.label}
                <span className="ml-2 font-normal text-fg-subtle">
                  {new Date(day.date).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
                </span>
              </p>
              <span className="text-xs text-fg-muted">
                {day.availableMinutes > 0 ? `${Math.round((day.availableMinutes / 60) * 10) / 10}h scheduled` : "No study blocks"}
              </span>
            </div>

            <ul className="mt-3 space-y-2">
              {day.tasks.map((task, index) => (
                <li key={index}>
                  {task.kind === "rest" ? (
                    <div className="flex items-center gap-2 rounded-xl border border-dashed border-line p-3 text-sm text-fg-muted">
                      <Coffee className="h-4 w-4" aria-hidden /> {task.title}
                    </div>
                  ) : (
                    <Link
                      href={task.href}
                      className="flex items-start gap-3 rounded-xl border border-line p-3 transition-colors hover:border-line-strong hover:bg-surface-2"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium">{task.title}</p>
                        <p className="mt-0.5 text-xs text-fg-muted">{task.reason}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <Badge tone={KIND_TONE[task.kind] ?? "neutral"} className="capitalize">
                          {task.kind}
                        </Badge>
                        <span className="text-xs tabular-nums text-fg-subtle">{task.minutes}m</span>
                        <ArrowRight className="h-3.5 w-3.5 text-fg-subtle" aria-hidden />
                      </div>
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
    </>
  );
}
