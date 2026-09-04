"use client";

import * as React from "react";
import { AlarmClock, Pause, Play, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { ProgressBar } from "@/components/ui/progress";
import { cn } from "@/lib/utils/cn";
import { formatClock } from "@/lib/utils/format";

const PRESETS = [
  { label: "JEE Main · 180 min", minutes: 180, sections: 3 },
  { label: "JEE Advanced paper · 180 min", minutes: 180, sections: 3 },
  { label: "Sectional · 60 min", minutes: 60, sections: 1 },
  { label: "Sprint · 30 min", minutes: 30, sections: 1 },
];

export function PaperTimer() {
  const [totalMinutes, setTotalMinutes] = React.useState(180);
  const [sections, setSections] = React.useState(3);
  const [remaining, setRemaining] = React.useState(180 * 60);
  const [running, setRunning] = React.useState(false);

  React.useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          window.setTimeout(() => setRunning(false), 0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  React.useEffect(() => {
    if (!running) return;
    const original = document.title;
    document.title = `${formatClock(remaining)} left`;
    return () => {
      document.title = original;
    };
  }, [remaining, running]);

  const total = totalMinutes * 60;
  const elapsed = total - remaining;
  const sectionLength = total / sections;
  const currentSection = Math.min(sections, Math.floor(elapsed / sectionLength) + 1);
  const sectionRemaining = Math.max(0, Math.ceil(sectionLength * currentSection - elapsed));
  const overSectionPace = elapsed > sectionLength * currentSection;

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
      <Card
        className={cn(
          "flex flex-col items-center justify-center p-10 transition-colors",
          remaining === 0 && "border-danger",
          remaining > 0 && remaining < 300 && "border-amber-400",
        )}
      >
        <Badge tone={remaining === 0 ? "danger" : remaining < 300 ? "warning" : "brand"}>
          {remaining === 0 ? "Time up" : `Section ${currentSection} of ${sections}`}
        </Badge>
        <p className="mt-5 text-6xl font-semibold tabular-nums sm:text-7xl">{formatClock(remaining)}</p>
        <p className="mt-1 text-sm text-fg-muted">
          {remaining === 0 ? "Pens down." : `${formatClock(sectionRemaining)} left in this section at an even pace`}
        </p>

        <div className="mt-6 w-full max-w-md">
          <ProgressBar value={elapsed} max={total} />
          <div className="mt-1.5 flex justify-between text-xs text-fg-subtle">
            <span>{Math.round((elapsed / total) * 100)}% elapsed</span>
            <span>{totalMinutes} min paper</span>
          </div>
        </div>

        <div className="mt-7 flex flex-wrap justify-center gap-2">
          <Button size="lg" onClick={() => setRunning((prev) => !prev)} disabled={remaining === 0}>
            {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {running ? "Pause" : elapsed === 0 ? "Start paper" : "Resume"}
          </Button>
          <Button
            variant="outline"
            size="lg"
            onClick={() => {
              setRunning(false);
              setRemaining(totalMinutes * 60);
            }}
          >
            <RotateCcw className="h-4 w-4" /> Reset
          </Button>
        </div>

        {overSectionPace && running ? (
          <p className="mt-4 text-sm font-medium text-amber-600 dark:text-amber-400">
            You are behind an even section pace — move on and come back.
          </p>
        ) : null}
      </Card>

      <div className="space-y-4">
        <Card className="p-5">
          <p className="text-sm font-semibold">Presets</p>
          <div className="mt-3 space-y-1.5">
            {PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                disabled={running}
                onClick={() => {
                  setTotalMinutes(preset.minutes);
                  setSections(preset.sections);
                  setRemaining(preset.minutes * 60);
                }}
                className={cn(
                  "flex w-full items-center gap-2 rounded-xl border border-line p-3 text-left text-sm transition-colors hover:bg-surface-2 disabled:opacity-50",
                  totalMinutes === preset.minutes && sections === preset.sections && "border-brand text-brand",
                )}
              >
                <AlarmClock className="h-4 w-4" aria-hidden /> {preset.label}
              </button>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <p className="text-sm font-semibold">Custom</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-fg-muted">Minutes</span>
              <Input
                type="number"
                min={5}
                max={360}
                value={totalMinutes}
                disabled={running}
                onChange={(e) => {
                  const next = Math.max(5, Math.min(360, Number(e.target.value) || 5));
                  setTotalMinutes(next);
                  setRemaining(next * 60);
                }}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-fg-muted">Sections</span>
              <Input
                type="number"
                min={1}
                max={5}
                value={sections}
                disabled={running}
                onChange={(e) => setSections(Math.max(1, Math.min(5, Number(e.target.value) || 1)))}
              />
            </label>
          </div>
          <p className="mt-3 text-xs text-fg-subtle">
            This is a plain timer for paper-based practice. For timed practice inside the app, use a mock test instead —
            it records the attempt.
          </p>
        </Card>
      </div>
    </div>
  );
}
