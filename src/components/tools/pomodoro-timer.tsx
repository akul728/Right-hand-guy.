"use client";

import * as React from "react";
import { Coffee, Pause, Play, RotateCcw, SkipForward } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Select } from "@/components/ui/input";
import { ProgressRing } from "@/components/ui/progress";
import { useToast } from "@/components/ui/toast";
import { logStudySession } from "@/lib/actions/planner";
import { formatClock } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

type Phase = "focus" | "short" | "long";

const PHASE_LABEL: Record<Phase, string> = { focus: "Focus", short: "Short break", long: "Long break" };

export function PomodoroTimer({
  subjects,
  todayMinutes,
}: {
  subjects: { id: string; name: string }[];
  todayMinutes: number;
}) {
  const { toast } = useToast();
  const [focusMinutes, setFocusMinutes] = React.useState(25);
  const [shortMinutes, setShortMinutes] = React.useState(5);
  const [longMinutes, setLongMinutes] = React.useState(15);
  const [phase, setPhase] = React.useState<Phase>("focus");
  const [remaining, setRemaining] = React.useState(25 * 60);
  const [running, setRunning] = React.useState(false);
  const [completedFocus, setCompletedFocus] = React.useState(0);
  const [loggedMinutes, setLoggedMinutes] = React.useState(todayMinutes);
  const [subjectId, setSubjectId] = React.useState("");
  const [topic, setTopic] = React.useState("");

  const phaseLength = phase === "focus" ? focusMinutes * 60 : phase === "short" ? shortMinutes * 60 : longMinutes * 60;

  const finishPhaseRef = React.useRef<() => void>(() => {});

  const logFocus = React.useCallback(
    async (minutes: number) => {
      if (minutes < 1) return;
      const result = await logStudySession({
        type: "pomodoro",
        minutes,
        subjectId: subjectId || null,
        topic: topic || null,
      });
      if (result.ok) {
        setLoggedMinutes((prev) => prev + minutes);
        toast({ title: `${minutes} focused minutes logged`, tone: "success" });
      } else {
        toast({ title: result.error, tone: "error" });
      }
    },
    [subjectId, topic, toast],
  );

  finishPhaseRef.current = () => {
    if (phase === "focus") {
      const next = completedFocus + 1;
      setCompletedFocus(next);
      void logFocus(focusMinutes);
      const nextPhase: Phase = next % 4 === 0 ? "long" : "short";
      setPhase(nextPhase);
      setRemaining((nextPhase === "long" ? longMinutes : shortMinutes) * 60);
      if (next >= 8) {
        toast({
          title: "That is eight focus blocks today",
          description: "Long sessions have diminishing returns — take a proper break.",
          tone: "warning",
        });
      }
    } else {
      setPhase("focus");
      setRemaining(focusMinutes * 60);
    }
    setRunning(false);
    if (typeof window !== "undefined" && "vibrate" in navigator) navigator.vibrate?.(200);
  };

  React.useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          window.setTimeout(() => finishPhaseRef.current(), 0);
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
    document.title = `${formatClock(remaining)} · ${PHASE_LABEL[phase]}`;
    return () => {
      document.title = original;
    };
  }, [remaining, running, phase]);

  const reset = () => {
    setRunning(false);
    setRemaining(phaseLength);
  };

  const skip = () => {
    setRunning(false);
    if (phase === "focus") {
      const elapsed = Math.floor((phaseLength - remaining) / 60);
      if (elapsed >= 1) void logFocus(elapsed);
      setPhase("short");
      setRemaining(shortMinutes * 60);
    } else {
      setPhase("focus");
      setRemaining(focusMinutes * 60);
    }
  };

  const progress = phaseLength > 0 ? ((phaseLength - remaining) / phaseLength) * 100 : 0;

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
      <Card className="flex flex-col items-center p-8">
        <Badge tone={phase === "focus" ? "brand" : "success"}>{PHASE_LABEL[phase]}</Badge>

        <div className="my-6">
          <ProgressRing value={progress} size={220} stroke={12}>
            <span className="text-5xl font-semibold tabular-nums">{formatClock(remaining)}</span>
            <span className="mt-1 block text-xs text-fg-muted">
              {completedFocus} {completedFocus === 1 ? "block" : "blocks"} done today
            </span>
          </ProgressRing>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button size="lg" onClick={() => setRunning((prev) => !prev)}>
            {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {running ? "Pause" : remaining === phaseLength ? "Start" : "Resume"}
          </Button>
          <Button variant="outline" size="lg" onClick={reset}>
            <RotateCcw className="h-4 w-4" /> Reset
          </Button>
          <Button variant="ghost" size="lg" onClick={skip}>
            <SkipForward className="h-4 w-4" /> Skip
          </Button>
        </div>

        <p className="mt-5 text-center text-xs text-fg-subtle">
          Finished focus blocks are logged as real study time — they show up in your analytics.
        </p>
      </Card>

      <div className="space-y-4">
        <Card className="p-5">
          <p className="text-sm font-semibold">What are you working on?</p>
          <div className="mt-3 space-y-3">
            <Field label="Subject">
              <Select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} disabled={running}>
                <option value="">Not specified</option>
                {subjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Topic" hint="Optional">
              <Input
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g. Rotational motion"
                disabled={running}
              />
            </Field>
          </div>
        </Card>

        <Card className="p-5">
          <p className="text-sm font-semibold">Timer lengths</p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {[
              { label: "Focus", value: focusMinutes, set: setFocusMinutes, max: 90 },
              { label: "Short", value: shortMinutes, set: setShortMinutes, max: 30 },
              { label: "Long", value: longMinutes, set: setLongMinutes, max: 60 },
            ].map((item) => (
              <label key={item.label} className="block">
                <span className="mb-1 block text-xs font-medium text-fg-muted">{item.label}</span>
                <Input
                  type="number"
                  min={1}
                  max={item.max}
                  value={item.value}
                  disabled={running}
                  onChange={(e) => {
                    const next = Math.max(1, Math.min(item.max, Number(e.target.value) || 1));
                    item.set(next);
                    if (
                      (item.label === "Focus" && phase === "focus") ||
                      (item.label === "Short" && phase === "short") ||
                      (item.label === "Long" && phase === "long")
                    ) {
                      setRemaining(next * 60);
                    }
                  }}
                />
              </label>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {[
              { label: "25/5", focus: 25, short: 5 },
              { label: "50/10", focus: 50, short: 10 },
              { label: "15/3", focus: 15, short: 3 },
            ].map((preset) => (
              <button
                key={preset.label}
                type="button"
                disabled={running}
                onClick={() => {
                  setFocusMinutes(preset.focus);
                  setShortMinutes(preset.short);
                  if (phase === "focus") setRemaining(preset.focus * 60);
                }}
                className={cn(
                  "rounded-full border border-line px-3 py-1.5 text-xs font-medium transition-colors hover:bg-surface-2 disabled:opacity-50",
                  focusMinutes === preset.focus && shortMinutes === preset.short && "border-brand text-brand",
                )}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <p className="text-sm font-semibold">Today</p>
          <p className="mt-2 text-3xl font-semibold tabular-nums">
            {Math.floor(loggedMinutes / 60)}h {loggedMinutes % 60}m
          </p>
          <p className="text-xs text-fg-muted">study time logged across all timers</p>
          {loggedMinutes > 480 ? (
            <p className="mt-3 flex items-start gap-1.5 rounded-lg bg-amber-50 p-2.5 text-xs text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
              <Coffee className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
              Over eight hours today. Sleep is when the learning actually consolidates — stop soon.
            </p>
          ) : null}
        </Card>
      </div>
    </div>
  );
}
