"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { cn } from "@/lib/utils/cn";
import { completeOnboardingAction } from "@/lib/actions/auth";
import { useToast } from "@/components/ui/toast";

type Choice = { value: string; label: string; hint?: string };

const classChoices: Choice[] = [
  { value: "11", label: "Class 11", hint: "Building the foundation" },
  { value: "12", label: "Class 12", hint: "Boards + JEE together" },
  { value: "dropper", label: "Dropper / Other", hint: "Full-time preparation" },
];

const examChoices: Choice[] = [
  { value: "main", label: "JEE Main", hint: "NTA pattern, MCQ + numerical" },
  { value: "advanced", label: "JEE Advanced", hint: "IIT pattern, multi-format" },
  { value: "both", label: "Both", hint: "Main now, Advanced next" },
];

const levelChoices: Choice[] = [
  { value: "starting", label: "Just starting", hint: "Getting the basics in place" },
  { value: "beginner", label: "Beginner", hint: "Comfortable with some chapters" },
  { value: "intermediate", label: "Intermediate", hint: "Regular practice, mixed accuracy" },
  { value: "advanced", label: "Advanced", hint: "Consistent mocks and revision" },
];

const hourChoices: Choice[] = [
  { value: "90", label: "1.5 hours", hint: "Alongside school" },
  { value: "180", label: "3 hours", hint: "Balanced" },
  { value: "300", label: "5 hours", hint: "Serious routine" },
  { value: "420", label: "7 hours", hint: "Full-time — remember to rest" },
];

const subjectChoices: Choice[] = [
  { value: "physics", label: "Physics" },
  { value: "chemistry", label: "Chemistry" },
  { value: "mathematics", label: "Mathematics" },
];

function ChoiceGrid({
  choices,
  value,
  onSelect,
  columns = 1,
}: {
  choices: Choice[];
  value: string;
  onSelect: (value: string) => void;
  columns?: 1 | 2;
}) {
  return (
    <div className={cn("grid gap-2.5", columns === 2 ? "sm:grid-cols-2" : "")}>
      {choices.map((choice) => {
        const active = choice.value === value;
        return (
          <button
            key={choice.value}
            type="button"
            onClick={() => onSelect(choice.value)}
            aria-pressed={active}
            className={cn(
              "flex items-center justify-between gap-3 rounded-xl border p-4 text-left transition-all",
              active
                ? "border-brand bg-brand-soft ring-2 ring-[var(--brand)]/25"
                : "border-line bg-surface hover:border-line-strong",
            )}
          >
            <span>
              <span className={cn("block text-sm font-semibold", active ? "text-brand dark:text-indigo-200" : "text-fg")}>
                {choice.label}
              </span>
              {choice.hint ? <span className="mt-0.5 block text-xs text-fg-muted">{choice.hint}</span> : null}
            </span>
            {active ? <Check className="h-4 w-4 shrink-0 text-brand" aria-hidden /> : null}
          </button>
        );
      })}
    </div>
  );
}

const defaultExamDate = () => {
  const d = new Date();
  d.setMonth(d.getMonth() + 6);
  return d.toISOString().slice(0, 10);
};

export function OnboardingWizard({ initialName }: { initialName: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [step, setStep] = React.useState(0);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [form, setForm] = React.useState({
    name: initialName,
    classLevel: "12",
    targetExam: "both",
    examDate: defaultExamDate(),
    prepLevel: "beginner",
    dailyStudyMinutes: "180",
    targetScore: "",
    targetRank: "",
    subjects: ["physics", "chemistry", "mathematics"],
  });

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const steps = [
    {
      title: "Let's set up your JEE preparation",
      description: "Six quick questions. You can change all of this later in your profile.",
      content: (
        <Field label="What should we call you?" htmlFor="name">
          <Input
            id="name"
            value={form.name}
            onChange={(e) => set("name", e.target.value)}
            placeholder="Your name"
            autoFocus
          />
        </Field>
      ),
      valid: form.name.trim().length >= 2,
    },
    {
      title: "Which class are you in?",
      description: "This shapes the chapter order in your planner.",
      content: <ChoiceGrid choices={classChoices} value={form.classLevel} onSelect={(v) => set("classLevel", v)} />,
      valid: true,
    },
    {
      title: "What are you targeting?",
      description: "You can practise both patterns regardless of this choice.",
      content: <ChoiceGrid choices={examChoices} value={form.targetExam} onSelect={(v) => set("targetExam", v)} />,
      valid: true,
    },
    {
      title: "When is your exam?",
      description: "Used for the countdown and to pace your study plan.",
      content: (
        <Field label="Target exam date" htmlFor="examDate">
          <Input
            id="examDate"
            type="date"
            value={form.examDate}
            min={new Date().toISOString().slice(0, 10)}
            onChange={(e) => set("examDate", e.target.value)}
          />
        </Field>
      ),
      valid: Boolean(form.examDate),
    },
    {
      title: "Where are you right now?",
      description: "Be honest — this only calibrates recommendations.",
      content: <ChoiceGrid choices={levelChoices} value={form.prepLevel} onSelect={(v) => set("prepLevel", v)} columns={2} />,
      valid: true,
    },
    {
      title: "How much can you study daily?",
      description: "Plan for a schedule you can repeat, not your best-ever day.",
      content: (
        <>
          <ChoiceGrid
            choices={hourChoices}
            value={form.dailyStudyMinutes}
            onSelect={(v) => set("dailyStudyMinutes", v)}
            columns={2}
          />
          <p className="mt-3 rounded-xl bg-surface-2 px-3.5 py-2.5 text-xs text-fg-muted">
            We never reward all-nighters. Sleep and breaks are part of a working plan.
          </p>
        </>
      ),
      valid: true,
    },
    {
      title: "Any target score or rank?",
      description: "Optional — it just personalises your countdown card.",
      content: (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Target score (out of 300)" htmlFor="targetScore">
              <Input
                id="targetScore"
                type="number"
                inputMode="numeric"
                value={form.targetScore}
                onChange={(e) => set("targetScore", e.target.value)}
                placeholder="e.g. 250"
              />
            </Field>
            <Field label="Target rank" htmlFor="targetRank">
              <Input
                id="targetRank"
                type="number"
                inputMode="numeric"
                value={form.targetRank}
                onChange={(e) => set("targetRank", e.target.value)}
                placeholder="e.g. 2000"
              />
            </Field>
          </div>
          <Field label="Subjects you're preparing" hint="Most JEE aspirants keep all three.">
            <div className="flex flex-wrap gap-2">
              {subjectChoices.map((subject) => {
                const active = form.subjects.includes(subject.value);
                return (
                  <button
                    key={subject.value}
                    type="button"
                    onClick={() =>
                      set(
                        "subjects",
                        active
                          ? form.subjects.filter((s) => s !== subject.value)
                          : [...form.subjects, subject.value],
                      )
                    }
                    aria-pressed={active}
                    className={cn(
                      "rounded-xl border px-4 py-2 text-sm font-medium transition-all",
                      active
                        ? "border-brand bg-brand-soft text-brand dark:text-indigo-200"
                        : "border-line text-fg-muted hover:border-line-strong",
                    )}
                  >
                    {subject.label}
                  </button>
                );
              })}
            </div>
          </Field>
        </div>
      ),
      valid: form.subjects.length > 0,
    },
  ];

  const current = steps[step];
  const isLast = step === steps.length - 1;

  const submit = async () => {
    setSaving(true);
    setError(null);
    const result = await completeOnboardingAction({
      name: form.name,
      classLevel: form.classLevel,
      targetExam: form.targetExam,
      examDate: form.examDate,
      prepLevel: form.prepLevel,
      dailyStudyMinutes: Number(form.dailyStudyMinutes),
      targetScore: form.targetScore ? Number(form.targetScore) : null,
      targetRank: form.targetRank ? Number(form.targetRank) : null,
      subjects: form.subjects,
    });
    setSaving(false);
    if (!result.ok) {
      setError(result.error ?? "Please review your answers.");
      return;
    }
    toast({ title: "You're all set", description: "Your dashboard is ready." });
    router.push("/dashboard");
    router.refresh();
  };

  return (
    <div className="mx-auto w-full max-w-xl px-5 py-10 sm:py-16">
      <div className="mb-8 flex items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-white">
          <Sparkles className="h-5 w-5" aria-hidden />
        </span>
        <span className="text-base font-semibold">JEE Study OS</span>
      </div>

      <div className="mb-8">
        <div className="mb-2 flex items-center justify-between text-xs font-medium text-fg-subtle">
          <span>
            Step {step + 1} of {steps.length}
          </span>
          <span>{Math.round(((step + 1) / steps.length) * 100)}%</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-surface-3">
          <div
            className="h-full rounded-full bg-brand transition-[width] duration-500"
            style={{ width: `${((step + 1) / steps.length) * 100}%` }}
          />
        </div>
      </div>

      <div key={step} className="animate-in">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{current.title}</h1>
        <p className="mt-2 text-sm text-fg-muted">{current.description}</p>
        <div className="mt-6">{current.content}</div>
      </div>

      {error ? (
        <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
          {error}
        </p>
      ) : null}

      <div className="mt-8 flex items-center justify-between gap-3">
        <Button variant="ghost" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0 || saving}>
          <ArrowLeft className="h-4 w-4" /> Back
        </Button>
        {isLast ? (
          <Button onClick={() => void submit()} loading={saving} size="lg">
            Finish setup <Check className="h-4 w-4" />
          </Button>
        ) : (
          <Button onClick={() => setStep((s) => s + 1)} disabled={!current.valid} size="lg">
            Continue <ArrowRight className="h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  );
}
