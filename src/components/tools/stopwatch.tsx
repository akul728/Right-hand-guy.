"use client";

import * as React from "react";
import { Flag, Pause, Play, RotateCcw, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { logStudySession } from "@/lib/actions/planner";
import { formatClock } from "@/lib/utils/format";

export function Stopwatch({ subjects }: { subjects: { id: string; name: string }[] }) {
  const { toast } = useToast();
  const [elapsed, setElapsed] = React.useState(0); // centiseconds
  const [running, setRunning] = React.useState(false);
  const [laps, setLaps] = React.useState<number[]>([]);
  const [subjectId, setSubjectId] = React.useState("");
  const [topic, setTopic] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!running) return;
    const started = Date.now() - elapsed * 10;
    const id = window.setInterval(() => setElapsed(Math.floor((Date.now() - started) / 10)), 50);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);

  const seconds = Math.floor(elapsed / 100);
  const centis = elapsed % 100;

  const save = async () => {
    const minutes = Math.round(seconds / 60);
    if (minutes < 1) {
      toast({ title: "Run the timer for at least a minute before logging it.", tone: "warning" });
      return;
    }
    setSaving(true);
    const result = await logStudySession({
      type: "stopwatch",
      minutes,
      subjectId: subjectId || null,
      topic: topic || null,
    });
    setSaving(false);
    if (!result.ok) toast({ title: result.error, tone: "error" });
    else {
      toast({ title: result.message ?? "Logged", tone: "success" });
      setElapsed(0);
      setLaps([]);
      setRunning(false);
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
      <Card className="flex flex-col items-center justify-center p-10">
        <p className="text-6xl font-semibold tabular-nums sm:text-7xl">
          {formatClock(seconds)}
          <span className="text-2xl text-fg-muted">.{String(centis).padStart(2, "0")}</span>
        </p>

        <div className="mt-8 flex flex-wrap justify-center gap-2">
          <Button size="lg" onClick={() => setRunning((prev) => !prev)}>
            {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {running ? "Pause" : elapsed === 0 ? "Start" : "Resume"}
          </Button>
          <Button
            variant="outline"
            size="lg"
            disabled={!running}
            onClick={() => setLaps((prev) => [elapsed, ...prev].slice(0, 30))}
          >
            <Flag className="h-4 w-4" /> Lap
          </Button>
          <Button
            variant="ghost"
            size="lg"
            onClick={() => {
              setRunning(false);
              setElapsed(0);
              setLaps([]);
            }}
          >
            <RotateCcw className="h-4 w-4" /> Reset
          </Button>
        </div>

        {laps.length > 0 ? (
          <ul className="scrollbar-thin mt-6 max-h-48 w-full max-w-sm overflow-y-auto rounded-xl border border-line">
            {laps.map((lap, index) => {
              const previous = laps[index + 1] ?? 0;
              return (
                <li
                  key={index}
                  className="flex items-center justify-between border-b border-line px-3 py-2 text-sm last:border-0"
                >
                  <span className="text-fg-muted">Lap {laps.length - index}</span>
                  <span className="tabular-nums text-fg-subtle">
                    +{formatClock(Math.floor((lap - previous) / 100))}
                  </span>
                  <span className="font-medium tabular-nums">{formatClock(Math.floor(lap / 100))}</span>
                </li>
              );
            })}
          </ul>
        ) : null}
      </Card>

      <div className="space-y-4">
        <Card className="p-5">
          <p className="text-sm font-semibold">Log this session</p>
          <div className="mt-3 space-y-3">
            <Field label="Subject">
              <Select value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
                <option value="">Not specified</option>
                {subjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="What did you work on?">
              <Input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. Electrostatics theory" />
            </Field>
            <Button className="w-full" onClick={() => void save()} loading={saving} disabled={seconds < 60}>
              <Save className="h-4 w-4" /> Log {Math.round(seconds / 60)} minutes
            </Button>
            <p className="text-xs text-fg-subtle">
              Logged time feeds your analytics and habit tracker, so only log time you actually studied.
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}
