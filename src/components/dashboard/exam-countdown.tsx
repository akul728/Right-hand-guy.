"use client";

import * as React from "react";
import Link from "next/link";
import { Hourglass } from "lucide-react";
import { Card } from "@/components/ui/card";

function diff(target: number) {
  const total = Math.max(0, target - Date.now());
  return {
    days: Math.floor(total / 86_400_000),
    hours: Math.floor((total % 86_400_000) / 3_600_000),
    minutes: Math.floor((total % 3_600_000) / 60_000),
    seconds: Math.floor((total % 60_000) / 1000),
    over: target - Date.now() <= 0,
  };
}

export function ExamCountdown({
  name,
  date,
  target,
  compact,
}: {
  name: string;
  date: string;
  target?: string | null;
  compact?: boolean;
}) {
  const targetTime = React.useMemo(() => new Date(date).getTime(), [date]);
  const [time, setTime] = React.useState(() => diff(targetTime));

  React.useEffect(() => {
    const id = window.setInterval(() => setTime(diff(targetTime)), 1000);
    return () => window.clearInterval(id);
  }, [targetTime]);

  const blocks = [
    { label: "Days", value: time.days },
    { label: "Hours", value: time.hours },
    { label: "Mins", value: time.minutes },
    { label: "Secs", value: time.seconds },
  ];

  if (compact) {
    return (
      <div className="flex items-baseline gap-2">
        <span className="text-2xl font-semibold tabular-nums">{time.days}</span>
        <span className="text-sm text-fg-muted">days left</span>
      </div>
    );
  }

  return (
    <Card className="overflow-hidden border-0 bg-gradient-to-br from-indigo-600 via-indigo-600 to-violet-600 text-white">
      <div className="p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-white/70">Exam countdown</p>
            <p className="truncate text-lg font-semibold">{name}</p>
          </div>
          <Hourglass className="h-5 w-5 shrink-0 text-white/70" aria-hidden />
        </div>

        {time.over ? (
          <p className="mt-4 text-sm text-white/85">Exam day has arrived. All the best — you have prepared for this.</p>
        ) : (
          <div className="mt-4 grid grid-cols-4 gap-2">
            {blocks.map((block) => (
              <div key={block.label} className="rounded-xl bg-white/10 py-2.5 text-center backdrop-blur-sm">
                <p className="text-xl font-semibold tabular-nums leading-none">
                  {String(block.value).padStart(2, "0")}
                </p>
                <p className="mt-1 text-[10px] uppercase tracking-wide text-white/70">{block.label}</p>
              </div>
            ))}
          </div>
        )}

        <div className="mt-4 flex items-center justify-between text-xs text-white/75">
          <span>{target ? `Target: ${target}` : "Set a target in Planner"}</span>
          <Link href="/planner/exams" className="font-medium underline underline-offset-2 hover:text-white">
            Manage
          </Link>
        </div>
      </div>
    </Card>
  );
}
