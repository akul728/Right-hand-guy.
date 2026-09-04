"use client";

import * as React from "react";
import { Calculator, Check, Flag, Star, X } from "lucide-react";
import { Badge, DifficultyBadge, SourceBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils/cn";
import { MISTAKE_TYPES } from "@/lib/config";
import { CalculatorPanel } from "@/components/tools/calculator-panel";

export type QuestionOption = { key: string; text: string };

export type QuestionViewModel = {
  id: string;
  exam: string;
  year: number | null;
  difficulty: string;
  questionType: string;
  questionText: string;
  questionImage: string | null;
  options: QuestionOption[];
  sourceType: string;
  source: string | null;
  subjectName: string;
  subjectCode: string;
  chapterName: string | null;
  topicName: string | null;
  concepts?: string[];
};

export type QuestionFeedback = {
  isCorrect: boolean;
  correctAnswer: string;
  solution?: string | null;
  concepts?: string[];
  timeTakenSeconds?: number;
};

export function QuestionMeta({ question }: { question: QuestionViewModel }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Badge tone="brand">{question.subjectName}</Badge>
      {question.chapterName ? <Badge tone="neutral">{question.chapterName}</Badge> : null}
      <DifficultyBadge difficulty={question.difficulty} />
      <Badge tone="outline" className="uppercase">
        {question.questionType === "numerical" ? "Numerical" : question.questionType.replace("-", " ")}
      </Badge>
      {question.year ? <Badge tone="info">{question.year}</Badge> : null}
      <SourceBadge sourceType={question.sourceType} />
    </div>
  );
}

export function QuestionBody({
  question,
  value,
  onChange,
  disabled,
  feedback,
}: {
  question: QuestionViewModel;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  feedback?: QuestionFeedback | null;
}) {
  const multi = question.questionType === "multiple-correct";
  const selectedKeys = multi ? value.split(",").filter(Boolean) : [value];

  const toggle = (key: string) => {
    if (disabled) return;
    if (!multi) {
      onChange(key);
      return;
    }
    const set = new Set(selectedKeys);
    if (set.has(key)) set.delete(key);
    else set.add(key);
    onChange([...set].sort().join(","));
  };

  return (
    <div>
      <p className="whitespace-pre-line text-[15px] leading-relaxed text-fg sm:text-base">{question.questionText}</p>

      {question.questionImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={question.questionImage}
          alt="Question diagram"
          className="mt-4 max-h-72 w-auto rounded-xl border border-line bg-white object-contain"
        />
      ) : null}

      {question.questionType === "numerical" ? (
        <div className="mt-5 max-w-xs">
          <label htmlFor={`numeric-${question.id}`} className="mb-1.5 block text-sm font-medium">
            Your answer
          </label>
          <Input
            id={`numeric-${question.id}`}
            inputMode="decimal"
            type="text"
            value={value}
            disabled={disabled}
            onChange={(e) => onChange(e.target.value.replace(/[^0-9.\-]/g, ""))}
            placeholder="Enter a number"
            className={cn(
              "text-lg font-medium tabular-nums",
              feedback && (feedback.isCorrect ? "border-success" : "border-danger"),
            )}
          />
          {feedback && !feedback.isCorrect ? (
            <p className="mt-2 text-sm text-fg-muted">
              Correct answer: <span className="font-semibold text-fg">{feedback.correctAnswer}</span>
            </p>
          ) : null}
        </div>
      ) : (
        <ul className="mt-5 space-y-2.5">
          {question.options.map((option) => {
            const selected = selectedKeys.includes(option.key);
            const isCorrectOption = feedback
              ? feedback.correctAnswer.split(",").map((k) => k.trim().toUpperCase()).includes(option.key)
              : false;
            const showWrong = Boolean(feedback) && selected && !isCorrectOption;

            return (
              <li key={option.key}>
                <button
                  type="button"
                  onClick={() => toggle(option.key)}
                  disabled={disabled}
                  aria-pressed={selected}
                  className={cn(
                    "flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition-all min-h-[52px]",
                    "disabled:cursor-default",
                    feedback && isCorrectOption
                      ? "border-success bg-emerald-50 dark:bg-emerald-500/10"
                      : showWrong
                        ? "border-danger bg-red-50 dark:bg-red-500/10"
                        : selected
                          ? "border-brand bg-brand-soft ring-2 ring-[var(--brand)]/20"
                          : "border-line bg-surface hover:border-line-strong hover:bg-surface-2",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-sm font-semibold",
                      feedback && isCorrectOption
                        ? "bg-success text-white"
                        : showWrong
                          ? "bg-danger text-white"
                          : selected
                            ? "bg-brand text-white"
                            : "bg-surface-3 text-fg-muted",
                    )}
                  >
                    {feedback && isCorrectOption ? (
                      <Check className="h-4 w-4" />
                    ) : showWrong ? (
                      <X className="h-4 w-4" />
                    ) : (
                      option.key
                    )}
                  </span>
                  <span className="pt-0.5 text-sm leading-relaxed">{option.text}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {multi ? (
        <p className="mt-2 text-xs text-fg-subtle">Select every option that applies.</p>
      ) : null}
    </div>
  );
}

export function FeedbackPanel({
  feedback,
  question,
  onSelectMistake,
  selectedMistake,
  savingMistake,
}: {
  feedback: QuestionFeedback;
  question: QuestionViewModel;
  onSelectMistake?: (type: string) => void;
  selectedMistake?: string | null;
  savingMistake?: boolean;
}) {
  return (
    <div
      className={cn(
        "mt-5 rounded-2xl border p-4",
        feedback.isCorrect
          ? "border-emerald-200 bg-emerald-50/60 dark:border-emerald-500/30 dark:bg-emerald-500/5"
          : "border-red-200 bg-red-50/50 dark:border-red-500/30 dark:bg-red-500/5",
      )}
      role="status"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p
          className={cn(
            "flex items-center gap-2 text-sm font-semibold",
            feedback.isCorrect ? "text-emerald-700 dark:text-emerald-300" : "text-red-700 dark:text-red-300",
          )}
        >
          {feedback.isCorrect ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}
          {feedback.isCorrect ? "Correct" : "Incorrect"}
        </p>
        <div className="flex items-center gap-2 text-xs text-fg-muted">
          {typeof feedback.timeTakenSeconds === "number" ? <span>{feedback.timeTakenSeconds}s taken</span> : null}
          <span className="capitalize">{question.difficulty}</span>
        </div>
      </div>

      {!feedback.isCorrect ? (
        <p className="mt-2 text-sm text-fg">
          Correct answer: <span className="font-semibold">{feedback.correctAnswer}</span>
        </p>
      ) : null}

      {feedback.solution ? (
        <div className="mt-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-fg-subtle">Solution</p>
          <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-fg-muted">{feedback.solution}</p>
        </div>
      ) : null}

      {(feedback.concepts ?? question.concepts ?? []).length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-1.5">
          <span className="text-xs font-semibold uppercase tracking-wide text-fg-subtle">Concepts:</span>
          {(feedback.concepts ?? question.concepts ?? []).map((concept) => (
            <Badge key={concept} tone="neutral">
              {concept}
            </Badge>
          ))}
        </div>
      ) : null}

      {!feedback.isCorrect && onSelectMistake ? (
        <div className="mt-4 border-t border-line pt-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-fg-subtle">Why did you get it wrong?</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {MISTAKE_TYPES.map((type) => (
              <button
                key={type.value}
                type="button"
                title={type.hint}
                disabled={savingMistake}
                onClick={() => onSelectMistake(type.value)}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                  selectedMistake === type.value
                    ? "border-brand bg-brand text-white"
                    : "border-line bg-surface text-fg-muted hover:border-line-strong hover:text-fg",
                )}
              >
                {type.label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-fg-subtle">
            Tagging the reason makes your mistake analytics genuinely useful.
          </p>
        </div>
      ) : null}
    </div>
  );
}

export function QuestionToolbar({
  bookmarked,
  onBookmark,
  onReport,
  extra,
}: {
  bookmarked: boolean;
  onBookmark: () => void;
  onReport: () => void;
  extra?: React.ReactNode;
}) {
  const [calcOpen, setCalcOpen] = React.useState(false);

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {extra}
      <Button
        variant={bookmarked ? "soft" : "ghost"}
        size="sm"
        onClick={onBookmark}
        aria-pressed={bookmarked}
        title={bookmarked ? "Remove bookmark" : "Bookmark this question"}
      >
        <Star className={cn("h-4 w-4", bookmarked && "fill-current")} />
        <span className="hidden sm:inline">{bookmarked ? "Saved" : "Save"}</span>
      </Button>
      <Button variant="ghost" size="sm" onClick={() => setCalcOpen(true)} title="Open calculator">
        <Calculator className="h-4 w-4" />
        <span className="hidden sm:inline">Calculator</span>
      </Button>
      <Button variant="ghost" size="sm" onClick={onReport} title="Report an issue with this question">
        <Flag className="h-4 w-4" />
        <span className="hidden sm:inline">Report</span>
      </Button>
      <CalculatorPanel open={calcOpen} onClose={() => setCalcOpen(false)} />
    </div>
  );
}
