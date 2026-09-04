"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { updateProfile } from "@/lib/actions/profile";
import { cn } from "@/lib/utils/cn";

export type ProfileFormValues = {
  name: string;
  classLevel: string;
  targetExam: string;
  examDate: string | null;
  prepLevel: string;
  dailyStudyMinutes: number;
  targetScore: number | null;
  targetRank: number | null;
  avatarColor: string;
};

const COLORS = ["indigo", "emerald", "amber", "rose", "sky", "violet"];
const COLOR_CLASS: Record<string, string> = {
  indigo: "bg-indigo-500",
  emerald: "bg-emerald-500",
  amber: "bg-amber-500",
  rose: "bg-rose-500",
  sky: "bg-sky-500",
  violet: "bg-violet-500",
};

export function ProfileForm({ initial }: { initial: ProfileFormValues }) {
  const router = useRouter();
  const { toast } = useToast();
  const [values, setValues] = React.useState(initial);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [pending, setPending] = React.useState(false);

  const dirty = JSON.stringify(values) !== JSON.stringify(initial);

  const set = <K extends keyof ProfileFormValues>(key: K, value: ProfileFormValues[K]) =>
    setValues((prev) => ({ ...prev, [key]: value }));

  const save = async () => {
    setPending(true);
    setErrors({});
    const result = await updateProfile({
      name: values.name,
      classLevel: values.classLevel as "11" | "12" | "dropper",
      targetExam: values.targetExam as "main" | "advanced" | "both",
      examDate: values.examDate || null,
      prepLevel: values.prepLevel as "starting" | "beginner" | "intermediate" | "advanced",
      dailyStudyMinutes: values.dailyStudyMinutes,
      targetScore: values.targetScore,
      targetRank: values.targetRank,
      avatarColor: values.avatarColor,
    });
    setPending(false);
    if (!result.ok) {
      setErrors(result.fieldErrors ?? {});
      toast({ title: result.error, tone: "error" });
      return;
    }
    toast({ title: "Profile updated", tone: "success" });
    router.refresh();
  };

  return (
    <Card className="p-5">
      <p className="text-sm font-semibold">Your details</p>
      <p className="mt-0.5 text-xs text-fg-muted">
        These drive your dashboard targets, countdowns and the study plan generator.
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Field label="Name" error={errors.name} className="sm:col-span-2">
          <Input value={values.name} onChange={(e) => set("name", e.target.value)} maxLength={80} />
        </Field>

        <Field label="Class">
          <Select value={values.classLevel} onChange={(e) => set("classLevel", e.target.value)}>
            <option value="11">Class 11</option>
            <option value="12">Class 12</option>
            <option value="dropper">Dropper</option>
          </Select>
        </Field>

        <Field label="Target exam">
          <Select value={values.targetExam} onChange={(e) => set("targetExam", e.target.value)}>
            <option value="main">JEE Main</option>
            <option value="advanced">JEE Advanced</option>
            <option value="both">Both</option>
          </Select>
        </Field>

        <Field label="Exam date" hint="Used by every countdown and plan">
          <Input type="date" value={values.examDate ?? ""} onChange={(e) => set("examDate", e.target.value)} />
        </Field>

        <Field label="Preparation level">
          <Select value={values.prepLevel} onChange={(e) => set("prepLevel", e.target.value)}>
            <option value="starting">Just starting</option>
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </Select>
        </Field>

        <Field
          label="Daily study target (minutes)"
          error={errors.dailyStudyMinutes}
          hint="Capped at 10 hours — anything more is not a plan you can hold."
        >
          <Input
            type="number"
            min={30}
            max={600}
            step={15}
            value={values.dailyStudyMinutes}
            onChange={(e) => set("dailyStudyMinutes", Math.max(30, Math.min(600, Number(e.target.value) || 30)))}
          />
        </Field>

        <Field label="Target score" hint="Out of 300 for JEE Main">
          <Input
            type="number"
            min={0}
            max={360}
            value={values.targetScore ?? ""}
            onChange={(e) => set("targetScore", e.target.value === "" ? null : Number(e.target.value))}
          />
        </Field>

        <Field label="Target rank" className="sm:col-span-2">
          <Input
            type="number"
            min={1}
            value={values.targetRank ?? ""}
            onChange={(e) => set("targetRank", e.target.value === "" ? null : Number(e.target.value))}
          />
        </Field>
      </div>

      <div className="mt-4">
        <p className="mb-1.5 text-sm font-medium">Avatar colour</p>
        <div className="flex gap-2">
          {COLORS.map((color) => (
            <button
              key={color}
              type="button"
              aria-label={color}
              aria-pressed={values.avatarColor === color}
              onClick={() => set("avatarColor", color)}
              className={cn(
                "h-8 w-8 rounded-full ring-offset-2 ring-offset-[var(--surface)] transition-all",
                COLOR_CLASS[color],
                values.avatarColor === color && "ring-2 ring-[var(--ring)]",
              )}
            />
          ))}
        </div>
      </div>

      <div className="mt-5 flex items-center gap-2">
        <Button onClick={() => void save()} loading={pending} disabled={!dirty}>
          <Save className="h-4 w-4" /> Save changes
        </Button>
        {dirty ? <span className="text-xs text-fg-subtle">You have unsaved changes.</span> : null}
      </div>
    </Card>
  );
}
