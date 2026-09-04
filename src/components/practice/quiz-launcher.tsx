"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Sparkles, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { startPracticeSession } from "@/lib/actions/practice";
import { cn } from "@/lib/utils/cn";
import { subjectTheme } from "@/lib/config";

export type QuizPreset = {
  id: string;
  label: string;
  description: string;
  subject?: string;
  difficulty?: string;
  strategy?: "random" | "unattempted" | "mistakes" | "weak";
  count: number;
  minutes: number;
};

export function QuizLauncher({ presets, subjects }: { presets: QuizPreset[]; subjects: { code: string; name: string }[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, setPending] = React.useState<string | null>(null);

  const launch = async (preset: QuizPreset) => {
    setPending(preset.id);
    const result = await startPracticeSession({
      mode: "quiz",
      title: preset.label,
      subject: preset.subject,
      difficulty: preset.difficulty,
      strategy: preset.strategy ?? "random",
      count: preset.count,
      minutes: preset.minutes,
    });
    setPending(null);
    if (!result.ok) {
      toast({ title: result.error, tone: "error" });
      return;
    }
    router.push(`/practice/session/${result.data.sessionId}`);
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {presets.map((preset) => (
          <Card key={preset.id} className="flex flex-col p-4">
            <div className="flex items-center gap-2">
              <span className={cn("flex h-8 w-8 items-center justify-center rounded-lg", subjectTheme(preset.subject).bg)}>
                <Zap className={cn("h-4 w-4", subjectTheme(preset.subject).text)} aria-hidden />
              </span>
              <p className="text-sm font-semibold">{preset.label}</p>
            </div>
            <p className="mt-2 flex-1 text-xs leading-relaxed text-fg-muted">{preset.description}</p>
            <p className="mt-3 text-xs font-medium text-fg-subtle">
              {preset.count} questions · {preset.minutes} min
            </p>
            <Button
              className="mt-3 w-full"
              size="sm"
              variant="soft"
              loading={pending === preset.id}
              onClick={() => void launch(preset)}
            >
              <Sparkles className="h-4 w-4" /> Start quiz
            </Button>
          </Card>
        ))}
      </div>

      <Card className="p-5">
        <p className="text-sm font-semibold">Subject sprint</p>
        <p className="mt-1 text-xs text-fg-muted">Ten questions from one subject, five minutes on the clock.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {subjects.map((subject) => (
            <Button
              key={subject.code}
              variant="outline"
              size="sm"
              loading={pending === `sprint-${subject.code}`}
              onClick={() =>
                void launch({
                  id: `sprint-${subject.code}`,
                  label: `${subject.name} sprint`,
                  description: "",
                  subject: subject.code,
                  count: 10,
                  minutes: 5,
                })
              }
            >
              {subject.name}
            </Button>
          ))}
        </div>
      </Card>
    </div>
  );
}
