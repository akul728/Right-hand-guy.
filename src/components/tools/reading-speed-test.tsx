"use client";

import * as React from "react";
import { BookOpen, Play, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatClock } from "@/lib/utils/format";

/**
 * Reading speed matters in JEE because comprehension-heavy questions eat time.
 * The passages below are original, written for this tool.
 */
const PASSAGES = [
  {
    id: "physics",
    title: "Physics · measurement",
    text: `Every physical measurement carries an uncertainty, and treating that uncertainty as noise to be ignored is the fastest way to lose marks in a numerical question. When a length is quoted as 2.30 centimetres, the final digit is already an estimate; writing 2.3000 does not make the measurement better, it only makes the claim dishonest. In the laboratory this shows up as the difference between a least count and a true error, and in the exam it shows up as an answer that is technically correct but reported to a precision the data never supported. The rule most students memorise, that the result of a multiplication carries as many significant figures as the least precise input, is not an arbitrary convention. It is a compressed statement about how relative errors propagate. If one quantity is known to one part in a thousand and another to one part in ten, the product cannot be known better than one part in ten. Understanding that single sentence removes the need to memorise the rules at all.`,
  },
  {
    id: "chemistry",
    title: "Chemistry · equilibrium",
    text: `A reaction at equilibrium is not a reaction that has stopped. Molecules continue to collide, bonds continue to break and form, and the only thing that has become constant is the ratio of concentrations. This distinction is the reason Le Chatelier's principle works at all. When you add more reactant, you do not restart a dead reaction; you disturb a balance that was already dynamic, and the system shifts until the ratio is restored. Students often treat the equilibrium constant as a fixed property of the reaction, but it depends on temperature, and only on temperature. Pressure changes and concentration changes move the position of equilibrium without touching the constant. Catalysts change nothing about the position at all; they only shorten the time taken to arrive there. Keeping these three effects separate in your head is worth more in an examination than memorising a dozen worked examples.`,
  },
  {
    id: "maths",
    title: "Mathematics · limits",
    text: `The idea of a limit is often introduced as something a function approaches without reaching, which is an unhelpful description because it suggests motion where there is none. A limit is a statement about tolerance. It says that for any tolerance you demand around a value, no matter how small, there exists a neighbourhood of the input within which the function stays inside that tolerance. Nothing moves; the statement is entirely static. Once this is clear, the standard results stop being magic. The limit of sine of x divided by x, as x approaches zero, equals one because the sine function and its argument agree to first order near the origin, and the difference between them shrinks faster than either. Continuity, differentiability, and eventually integration are all built on this single quantified idea, which is why time spent understanding it properly repays itself throughout the syllabus.`,
  },
];

export function ReadingSpeedTest() {
  const [index, setIndex] = React.useState(0);
  const [phase, setPhase] = React.useState<"idle" | "reading" | "done">("idle");
  const [elapsed, setElapsed] = React.useState(0);
  const [history, setHistory] = React.useState<{ wpm: number; title: string }[]>([]);

  const passage = PASSAGES[index];
  const wordCount = passage.text.trim().split(/\s+/).length;

  React.useEffect(() => {
    if (phase !== "reading") return;
    const started = Date.now();
    const id = window.setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 500);
    return () => window.clearInterval(id);
  }, [phase]);

  const wpm = elapsed > 0 ? Math.round((wordCount / elapsed) * 60) : 0;

  const finish = () => {
    setPhase("done");
    if (elapsed > 5) setHistory((prev) => [{ wpm: Math.round((wordCount / elapsed) * 60), title: passage.title }, ...prev].slice(0, 5));
  };

  const verdict =
    wpm >= 300
      ? { label: "Fast", tone: "success" as const, note: "Comfortably quick. Check that comprehension is keeping up." }
      : wpm >= 200
        ? { label: "Typical", tone: "brand" as const, note: "Around the average for exam-style technical prose." }
        : { label: "Deliberate", tone: "warning" as const, note: "Slow is fine for theory, costly in a timed paper." };

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
      <Card className="p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {PASSAGES.map((item, itemIndex) => (
              <button
                key={item.id}
                type="button"
                disabled={phase === "reading"}
                onClick={() => {
                  setIndex(itemIndex);
                  setPhase("idle");
                  setElapsed(0);
                }}
                className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-50 ${
                  index === itemIndex
                    ? "border-brand bg-brand text-white"
                    : "border-line bg-surface text-fg-muted hover:text-fg"
                }`}
              >
                {item.title}
              </button>
            ))}
          </div>
          <span className="text-xs text-fg-subtle">{wordCount} words</span>
        </div>

        {phase === "idle" ? (
          <div className="rounded-xl border border-dashed border-line p-8 text-center">
            <BookOpen className="mx-auto h-6 w-6 text-brand" aria-hidden />
            <p className="mt-3 text-sm text-fg-muted">
              Read at your normal exam pace. Press start, read the passage once, then press done.
            </p>
            <Button className="mt-4" onClick={() => setPhase("reading")}>
              <Play className="h-4 w-4" /> Start reading
            </Button>
          </div>
        ) : (
          <>
            <p className="whitespace-pre-line text-[15px] leading-[1.85] text-fg">{passage.text}</p>
            <div className="mt-5 flex items-center justify-between gap-3 border-t border-line pt-4">
              <span className="text-lg font-semibold tabular-nums">{formatClock(elapsed)}</span>
              {phase === "reading" ? (
                <Button onClick={finish}>I have finished reading</Button>
              ) : (
                <Button
                  variant="outline"
                  onClick={() => {
                    setPhase("idle");
                    setElapsed(0);
                  }}
                >
                  <RotateCcw className="h-4 w-4" /> Try another
                </Button>
              )}
            </div>
          </>
        )}
      </Card>

      <div className="space-y-4">
        <Card className="p-5 text-center">
          <p className="text-xs uppercase tracking-wide text-fg-subtle">Reading speed</p>
          <p className="mt-1 text-4xl font-semibold tabular-nums">{phase === "done" ? wpm : "—"}</p>
          <p className="text-xs text-fg-muted">words per minute</p>
          {phase === "done" ? (
            <>
              <Badge tone={verdict.tone} className="mt-3">
                {verdict.label}
              </Badge>
              <p className="mt-2 text-xs text-fg-muted">{verdict.note}</p>
            </>
          ) : null}
        </Card>

        {history.length > 0 ? (
          <Card className="p-5">
            <p className="text-sm font-semibold">Recent attempts</p>
            <ul className="mt-2 space-y-1.5 text-sm">
              {history.map((item, i) => (
                <li key={i} className="flex justify-between gap-2">
                  <span className="truncate text-fg-muted">{item.title}</span>
                  <span className="font-medium tabular-nums">{item.wpm} wpm</span>
                </li>
              ))}
            </ul>
          </Card>
        ) : null}

        <Card className="p-4">
          <p className="text-xs leading-relaxed text-fg-muted">
            Speed only helps if comprehension holds. If you cannot summarise the passage in one sentence afterwards, you
            read it too fast — and that is exactly how comprehension-heavy questions are lost.
          </p>
        </Card>
      </div>
    </div>
  );
}
