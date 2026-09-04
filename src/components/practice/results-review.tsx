"use client";

import * as React from "react";
import { Check, ChevronDown, X, MinusCircle } from "lucide-react";
import { Badge, DifficultyBadge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { MISTAKE_TYPES } from "@/lib/config";
import { setMistakeReason, toggleBookmark } from "@/lib/actions/practice";
import { cn } from "@/lib/utils/cn";
import { ExplainQuestionButton } from "@/components/learn/explain-question-button";
import { Star } from "lucide-react";

export type ReviewItem = {
  id: string;
  position: number;
  questionText: string;
  options: { key: string; text: string }[];
  questionType: string;
  correctAnswer: string;
  solution: string | null;
  selectedAnswer: string | null;
  isCorrect: boolean | null;
  timeTakenSeconds: number;
  difficulty: string;
  subjectName: string;
  chapterName: string | null;
  concepts: string[];
  mistakeType: string | null;
  bookmarked: boolean;
};

type FilterKey = "all" | "correct" | "incorrect" | "skipped";

export function ResultsReview({ items }: { items: ReviewItem[] }) {
  const [filter, setFilter] = React.useState<FilterKey>("all");
  const [open, setOpen] = React.useState<string | null>(items.find((i) => i.isCorrect === false)?.id ?? null);

  const counts = {
    all: items.length,
    correct: items.filter((i) => i.isCorrect === true).length,
    incorrect: items.filter((i) => i.isCorrect === false).length,
    skipped: items.filter((i) => !i.selectedAnswer).length,
  };

  const filtered = items.filter((item) => {
    if (filter === "all") return true;
    if (filter === "correct") return item.isCorrect === true;
    if (filter === "incorrect") return item.isCorrect === false && Boolean(item.selectedAnswer);
    return !item.selectedAnswer;
  });

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-1.5">
        {(["all", "correct", "incorrect", "skipped"] as FilterKey[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            aria-pressed={filter === key}
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs font-medium capitalize transition-colors",
              filter === key
                ? "border-brand bg-brand text-white"
                : "border-line bg-surface text-fg-muted hover:text-fg",
            )}
          >
            {key} ({counts[key]})
          </button>
        ))}
      </div>

      <ul className="space-y-2">
        {filtered.map((item) => (
          <ReviewRow key={item.id} item={item} open={open === item.id} onToggle={() => setOpen(open === item.id ? null : item.id)} />
        ))}
        {filtered.length === 0 ? (
          <li className="rounded-xl border border-dashed border-line p-6 text-center text-sm text-fg-muted">
            Nothing in this bucket.
          </li>
        ) : null}
      </ul>
    </div>
  );
}

function ReviewRow({ item, open, onToggle }: { item: ReviewItem; open: boolean; onToggle: () => void }) {
  const { toast } = useToast();
  const [mistakeType, setMistakeType] = React.useState(item.mistakeType);
  const [bookmarked, setBookmarked] = React.useState(item.bookmarked);
  const skipped = !item.selectedAnswer;

  const saveMistake = async (type: string) => {
    setMistakeType(type);
    const result = await setMistakeReason(item.id, type);
    if (!result.ok) toast({ title: result.error, tone: "error" });
    else toast({ title: "Mistake tagged", description: "It will show up in your mistake analytics." });
  };

  const onBookmark = async () => {
    const next = !bookmarked;
    setBookmarked(next);
    const result = await toggleBookmark("question", item.id);
    if (!result.ok) {
      setBookmarked(!next);
      toast({ title: result.error, tone: "error" });
    }
  };

  return (
    <li className="overflow-hidden rounded-xl border border-line bg-surface">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-start gap-3 p-3.5 text-left transition-colors hover:bg-surface-2"
      >
        <span
          className={cn(
            "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-semibold",
            skipped
              ? "bg-surface-3 text-fg-muted"
              : item.isCorrect
                ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                : "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300",
          )}
        >
          {skipped ? <MinusCircle className="h-3.5 w-3.5" /> : item.isCorrect ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="mb-1 flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-fg-subtle">Q{item.position + 1}</span>
            <Badge tone="neutral">{item.chapterName ?? item.subjectName}</Badge>
            <DifficultyBadge difficulty={item.difficulty} />
            <span className="text-xs text-fg-subtle">{item.timeTakenSeconds}s</span>
          </span>
          <span className="line-clamp-2 block text-sm text-fg">{item.questionText}</span>
        </span>
        <ChevronDown className={cn("h-4 w-4 shrink-0 text-fg-subtle transition-transform", open && "rotate-180")} aria-hidden />
      </button>

      {open ? (
        <div className="border-t border-line bg-surface-2 p-4">
          <p className="whitespace-pre-line text-sm leading-relaxed text-fg">{item.questionText}</p>

          {item.options.length > 0 ? (
            <ul className="mt-3 space-y-1.5">
              {item.options.map((option) => {
                const isCorrect = item.correctAnswer.split(",").map((k) => k.trim().toUpperCase()).includes(option.key);
                const isChosen = (item.selectedAnswer ?? "").split(",").map((k) => k.trim().toUpperCase()).includes(option.key);
                return (
                  <li
                    key={option.key}
                    className={cn(
                      "flex items-start gap-2 rounded-lg border p-2.5 text-sm",
                      isCorrect
                        ? "border-success bg-emerald-50 dark:bg-emerald-500/10"
                        : isChosen
                          ? "border-danger bg-red-50 dark:bg-red-500/10"
                          : "border-line bg-surface",
                    )}
                  >
                    <span className="font-semibold">{option.key}.</span>
                    <span className="flex-1">{option.text}</span>
                    {isChosen ? <span className="text-xs text-fg-subtle">your answer</span> : null}
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="mt-3 flex flex-wrap gap-4 text-sm">
              <p>
                <span className="text-fg-muted">Your answer: </span>
                <span className={cn("font-semibold", item.isCorrect ? "text-success" : "text-danger")}>
                  {item.selectedAnswer ?? "skipped"}
                </span>
              </p>
              <p>
                <span className="text-fg-muted">Correct: </span>
                <span className="font-semibold text-success">{item.correctAnswer}</span>
              </p>
            </div>
          )}

          {item.solution ? (
            <div className="mt-3 rounded-lg border border-line bg-surface p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-fg-subtle">Solution</p>
              <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-fg-muted">{item.solution}</p>
            </div>
          ) : null}

          {item.isCorrect === false ? (
            <div className="mt-3">
              <ExplainQuestionButton questionId={item.id} />
            </div>
          ) : null}

          {item.concepts.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {item.concepts.map((concept) => (
                <Badge key={concept} tone="neutral">
                  {concept}
                </Badge>
              ))}
            </div>
          ) : null}

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3">
            <button
              type="button"
              onClick={() => void onBookmark()}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors",
                bookmarked ? "border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-300" : "border-line text-fg-muted hover:text-fg",
              )}
            >
              <Star className={cn("h-3.5 w-3.5", bookmarked && "fill-current")} />
              {bookmarked ? "Saved" : "Save"}
            </button>
          </div>

          {item.isCorrect === false ? (
            <div className="mt-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-fg-subtle">Why did you get it wrong?</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {MISTAKE_TYPES.map((type) => (
                  <button
                    key={type.value}
                    type="button"
                    title={type.hint}
                    onClick={() => void saveMistake(type.value)}
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                      mistakeType === type.value
                        ? "border-brand bg-brand text-white"
                        : "border-line bg-surface text-fg-muted hover:text-fg",
                    )}
                  >
                    {type.label}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}
