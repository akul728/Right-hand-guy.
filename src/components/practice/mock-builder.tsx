"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Minus, Play, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { startMockTest } from "@/lib/actions/mock";
import { DIFFICULTIES } from "@/lib/config";
import { cn } from "@/lib/utils/cn";

export type BuilderSubject = { code: string; name: string; available: number };

type SectionState = { subject: string; count: number; difficulty: string };

export function MockBuilder({ subjects }: { subjects: BuilderSubject[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [title, setTitle] = React.useState("Custom mock test");
  const [exam, setExam] = React.useState("jee-main");
  const [duration, setDuration] = React.useState(60);
  const [correctMarks, setCorrectMarks] = React.useState(4);
  const [negativeMarks, setNegativeMarks] = React.useState(-1);
  const [sections, setSections] = React.useState<SectionState[]>(
    subjects.slice(0, 3).map((subject) => ({ subject: subject.code, count: 10, difficulty: "all" })),
  );
  const [pending, setPending] = React.useState(false);

  const totalQuestions = sections.reduce((sum, section) => sum + section.count, 0);
  const shortfalls = sections
    .map((section) => {
      const subject = subjects.find((s) => s.code === section.subject);
      const available = subject?.available ?? 0;
      return { subject: subject?.name ?? section.subject, missing: Math.max(0, section.count - available), available };
    })
    .filter((row) => row.missing > 0);

  const updateSection = (index: number, patch: Partial<SectionState>) => {
    setSections((prev) => prev.map((section, i) => (i === index ? { ...section, ...patch } : section)));
  };

  const start = async () => {
    setPending(true);
    const result = await startMockTest({
      title,
      exam,
      kind: "custom",
      durationMinutes: duration,
      marking: { correct: correctMarks, incorrect: negativeMarks },
      sections: sections.map((section) => ({
        subject: section.subject,
        count: section.count,
        difficulty: section.difficulty === "all" ? undefined : section.difficulty,
      })),
    });
    setPending(false);
    if (!result.ok) {
      toast({ title: result.error, tone: "error" });
      return;
    }
    if (result.data.questionCount < result.data.requested) {
      toast({
        title: `Paper shortened to ${result.data.questionCount} questions`,
        description: "Your bank could not supply the full pattern. Import more questions for a full-length paper.",
        tone: "warning",
      });
    }
    router.push(`/practice/session/${result.data.sessionId}`);
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
      <Card className="p-5">
        <div className="grid-auto-fit grid gap-4">
          <Field label="Paper title">
            <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} />
          </Field>
          <Field label="Exam">
            <Select value={exam} onChange={(e) => setExam(e.target.value)}>
              <option value="jee-main">JEE Main</option>
              <option value="jee-advanced">JEE Advanced</option>
            </Select>
          </Field>
          <Field label="Duration (minutes)">
            <Input
              type="number"
              min={5}
              max={360}
              value={duration}
              onChange={(e) => setDuration(Math.max(5, Math.min(360, Number(e.target.value) || 5)))}
            />
          </Field>
          <Field label="Marks per correct answer">
            <Input
              type="number"
              min={1}
              max={10}
              value={correctMarks}
              onChange={(e) => setCorrectMarks(Math.max(1, Math.min(10, Number(e.target.value) || 1)))}
            />
          </Field>
          <Field label="Negative marking">
            <Select value={String(negativeMarks)} onChange={(e) => setNegativeMarks(Number(e.target.value))}>
              <option value="0">No negative marking</option>
              <option value="-1">−1 per wrong answer</option>
              <option value="-2">−2 per wrong answer</option>
            </Select>
          </Field>
        </div>

        <div className="mt-6">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-semibold">Sections</p>
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                setSections((prev) => [...prev, { subject: subjects[0]?.code ?? "physics", count: 10, difficulty: "all" }])
              }
              disabled={sections.length >= 6}
            >
              <Plus className="h-4 w-4" /> Add section
            </Button>
          </div>

          <ul className="space-y-2">
            {sections.map((section, index) => (
              <li key={index} className="flex flex-wrap items-end gap-2 rounded-xl border border-line p-3">
                <div className="min-w-[140px] flex-1">
                  <label className="mb-1 block text-xs font-medium text-fg-muted">Subject</label>
                  <Select value={section.subject} onChange={(e) => updateSection(index, { subject: e.target.value })}>
                    {subjects.map((subject) => (
                      <option key={subject.code} value={subject.code}>
                        {subject.name} ({subject.available})
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="w-28">
                  <label className="mb-1 block text-xs font-medium text-fg-muted">Questions</label>
                  <Input
                    type="number"
                    min={1}
                    max={60}
                    value={section.count}
                    onChange={(e) => updateSection(index, { count: Math.max(1, Math.min(60, Number(e.target.value) || 1)) })}
                  />
                </div>
                <div className="w-36">
                  <label className="mb-1 block text-xs font-medium text-fg-muted">Difficulty</label>
                  <Select value={section.difficulty} onChange={(e) => updateSection(index, { difficulty: e.target.value })}>
                    <option value="all">Mixed</option>
                    {DIFFICULTIES.map((difficulty) => (
                      <option key={difficulty} value={difficulty}>
                        {difficulty[0].toUpperCase() + difficulty.slice(1)}
                      </option>
                    ))}
                  </Select>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Remove section"
                  disabled={sections.length === 1}
                  onClick={() => setSections((prev) => prev.filter((_, i) => i !== index))}
                >
                  <Minus className="h-4 w-4" />
                </Button>
              </li>
            ))}
          </ul>
        </div>
      </Card>

      <div className="space-y-4">
        <Card className="p-5">
          <p className="text-sm font-semibold">Paper summary</p>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-fg-muted">Questions</dt>
              <dd className="font-semibold tabular-nums">{totalQuestions}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-fg-muted">Duration</dt>
              <dd className="font-semibold tabular-nums">{duration} min</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-fg-muted">Max score</dt>
              <dd className="font-semibold tabular-nums">{totalQuestions * correctMarks}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-fg-muted">Time per question</dt>
              <dd className="font-semibold tabular-nums">
                {totalQuestions > 0 ? Math.round((duration * 60) / totalQuestions) : 0}s
              </dd>
            </div>
          </dl>

          {shortfalls.length > 0 ? (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/5 dark:text-amber-200">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
              <div>
                <p className="font-semibold">Your bank is short on questions.</p>
                <ul className="mt-1 space-y-0.5">
                  {shortfalls.map((row) => (
                    <li key={row.subject}>
                      {row.subject}: only {row.available} available
                    </li>
                  ))}
                </ul>
                <p className="mt-1">The paper will be shortened rather than padded with repeats.</p>
              </div>
            </div>
          ) : null}

          <Button className={cn("mt-4 w-full")} size="lg" onClick={() => void start()} loading={pending}>
            <Play className="h-4 w-4" /> Start mock test
          </Button>
          <p className="mt-2 text-center text-xs text-fg-subtle">The timer starts as soon as the paper opens.</p>
        </Card>
      </div>
    </div>
  );
}
