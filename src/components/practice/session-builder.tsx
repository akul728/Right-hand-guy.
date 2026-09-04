"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Play, Shuffle, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Select } from "@/components/ui/input";
import { Segmented } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { startPracticeSession } from "@/lib/actions/practice";
import { DIFFICULTIES, EXAMS, QUESTION_TYPES } from "@/lib/config";
import { cn } from "@/lib/utils/cn";
import type { FilterTaxonomy } from "./question-filters";

type Mode = "practice" | "timed" | "test" | "mistake";
type Strategy = "random" | "unattempted" | "mistakes" | "bookmarks" | "weak";

const MODES: { value: Mode; label: string; hint: string }[] = [
  { value: "practice", label: "Practice", hint: "Instant feedback and solution after every question." },
  { value: "timed", label: "Timed", hint: "Instant feedback, but the clock is running." },
  { value: "test", label: "Test", hint: "Exam-like. No feedback until you submit." },
  { value: "mistake", label: "Mistakes", hint: "Only questions sitting in your mistake book." },
];

const STRATEGIES: { value: Strategy; label: string; hint: string }[] = [
  { value: "random", label: "Mixed", hint: "A random spread across your filters" },
  { value: "unattempted", label: "Fresh", hint: "Questions you have never attempted" },
  { value: "weak", label: "Weak areas", hint: "Chapters where your accuracy is lowest" },
  { value: "mistakes", label: "Mistake book", hint: "Questions you got wrong before" },
  { value: "bookmarks", label: "Saved", hint: "Only your bookmarked questions" },
];

export function SessionBuilder({
  taxonomy,
  defaults,
  availableCount,
}: {
  taxonomy: FilterTaxonomy;
  defaults?: Partial<Record<string, string>>;
  availableCount?: number;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [mode, setMode] = React.useState<Mode>((defaults?.mode as Mode) ?? "practice");
  const [strategy, setStrategy] = React.useState<Strategy>((defaults?.strategy as Strategy) ?? "random");
  const [exam, setExam] = React.useState(defaults?.exam ?? "all");
  const [subject, setSubject] = React.useState(defaults?.subject ?? "all");
  const [chapter, setChapter] = React.useState(defaults?.chapter ?? "all");
  const [difficulty, setDifficulty] = React.useState(defaults?.difficulty ?? "all");
  const [questionType, setQuestionType] = React.useState(defaults?.type ?? "all");
  const [count, setCount] = React.useState(Number(defaults?.count ?? 10));
  const [minutes, setMinutes] = React.useState(Number(defaults?.minutes ?? 15));
  const [pending, setPending] = React.useState(false);

  const chapters = React.useMemo(() => {
    if (subject === "all") return taxonomy.chapters;
    const found = taxonomy.subjects.find((s) => s.code === subject || s.id === subject);
    return found ? taxonomy.chapters.filter((c) => c.subjectId === found.id) : taxonomy.chapters;
  }, [subject, taxonomy]);

  const timed = mode === "timed" || mode === "test";

  const start = async () => {
    setPending(true);
    const result = await startPracticeSession({
      mode,
      strategy: mode === "mistake" ? "mistakes" : strategy,
      exam: exam === "all" ? undefined : exam,
      subject: subject === "all" ? undefined : subject,
      chapter: chapter === "all" ? undefined : chapter,
      difficulty: difficulty === "all" ? undefined : difficulty,
      questionType: questionType === "all" ? undefined : questionType,
      count,
      minutes: timed ? minutes : null,
    });
    setPending(false);
    if (!result.ok) {
      toast({ title: result.error, tone: "error" });
      return;
    }
    router.push(`/practice/session/${result.data.sessionId}`);
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
      <Card className="p-5">
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Session mode</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {MODES.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setMode(item.value)}
                aria-pressed={mode === item.value}
                className={cn(
                  "rounded-xl border p-3.5 text-left transition-all",
                  mode === item.value
                    ? "border-brand bg-brand-soft ring-2 ring-[var(--brand)]/20"
                    : "border-line bg-surface hover:border-line-strong",
                )}
              >
                <p className="text-sm font-semibold">{item.label}</p>
                <p className="mt-0.5 text-xs text-fg-muted">{item.hint}</p>
              </button>
            ))}
          </div>
        </fieldset>

        {mode !== "mistake" ? (
          <fieldset className="mt-6">
            <legend className="mb-2 text-sm font-semibold">Question selection</legend>
            <div className="flex flex-wrap gap-2">
              {STRATEGIES.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  title={item.hint}
                  onClick={() => setStrategy(item.value)}
                  aria-pressed={strategy === item.value}
                  className={cn(
                    "rounded-full border px-3.5 py-2 text-xs font-medium transition-colors",
                    strategy === item.value
                      ? "border-brand bg-brand text-white"
                      : "border-line bg-surface text-fg-muted hover:border-line-strong hover:text-fg",
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-fg-subtle">
              {STRATEGIES.find((s) => s.value === strategy)?.hint}
            </p>
          </fieldset>
        ) : null}

        <div className="grid-auto-fit mt-6 grid gap-4">
          <Field label="Exam">
            <Select value={exam} onChange={(e) => setExam(e.target.value)}>
              <option value="all">Both exams</option>
              {EXAMS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Subject">
            <Select
              value={subject}
              onChange={(e) => {
                setSubject(e.target.value);
                setChapter("all");
              }}
            >
              <option value="all">All subjects</option>
              {taxonomy.subjects.map((item) => (
                <option key={item.id} value={item.code ?? item.id}>
                  {item.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Chapter">
            <Select value={chapter} onChange={(e) => setChapter(e.target.value)}>
              <option value="all">All chapters</option>
              {chapters.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Difficulty">
            <Select value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
              <option value="all">Mixed</option>
              {DIFFICULTIES.map((item) => (
                <option key={item} value={item}>
                  {item[0].toUpperCase() + item.slice(1)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Question type">
            <Select value={questionType} onChange={(e) => setQuestionType(e.target.value)}>
              <option value="all">Any type</option>
              {QUESTION_TYPES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </Card>

      <div className="space-y-4">
        <Card className="p-5">
          <p className="text-sm font-semibold">How many questions?</p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {[5, 10, 15, 20, 30, 45].map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setCount(value)}
                aria-pressed={count === value}
                className={cn(
                  "h-10 w-12 rounded-xl border text-sm font-semibold transition-colors",
                  count === value
                    ? "border-brand bg-brand text-white"
                    : "border-line bg-surface text-fg-muted hover:text-fg",
                )}
              >
                {value}
              </button>
            ))}
          </div>
          <input
            type="range"
            min={5}
            max={60}
            step={5}
            value={count}
            onChange={(e) => setCount(Number(e.target.value))}
            aria-label="Number of questions"
            className="mt-4 w-full accent-[var(--brand)]"
          />

          {timed ? (
            <div className="mt-5 border-t border-line pt-4">
              <p className="flex items-center gap-2 text-sm font-semibold">
                <Timer className="h-4 w-4" aria-hidden /> Time limit
              </p>
              <div className="mt-3">
                <Segmented
                  ariaLabel="Time limit"
                  value={String(minutes)}
                  onChange={(value) => setMinutes(Number(value))}
                  options={[
                    { value: "10", label: "10m" },
                    { value: "15", label: "15m" },
                    { value: "30", label: "30m" },
                    { value: "60", label: "60m" },
                  ]}
                />
              </div>
              <p className="mt-2 text-xs text-fg-subtle">
                ≈ {(Math.round(((minutes * 60) / Math.max(1, count)) * 10) / 10).toFixed(0)}s per question.
              </p>
            </div>
          ) : null}

          {typeof availableCount === "number" ? (
            <p className="mt-4 rounded-xl bg-surface-2 p-3 text-xs text-fg-muted">
              <Shuffle className="mr-1 inline h-3.5 w-3.5" aria-hidden />
              {availableCount.toLocaleString()} questions currently match the bank filters.
            </p>
          ) : null}

          <Button className="mt-4 w-full" size="lg" onClick={() => void start()} loading={pending}>
            <Play className="h-4 w-4" /> Start session
          </Button>
        </Card>

        <Card className="p-4">
          <p className="text-xs leading-relaxed text-fg-muted">
            Your answers are saved as you go, so you can close the tab and resume the session later from
            <span className="font-medium text-fg"> Practice → History</span>.
          </p>
        </Card>
      </div>
    </div>
  );
}
