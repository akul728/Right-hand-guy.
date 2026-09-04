"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, NotebookPen, Trash2 } from "lucide-react";
import { Badge, DifficultyBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { ExplainQuestionButton } from "@/components/learn/explain-question-button";
import { useToast } from "@/components/ui/toast";
import { updateMistakeNote, updateMistakeStatus } from "@/lib/actions/practice";
import { MISTAKE_TYPES } from "@/lib/config";
import { cn } from "@/lib/utils/cn";
import { relativeTime } from "@/lib/utils/format";
import type { MistakeEntry } from "@/lib/queries/practice";

export function MistakeCard({ entry }: { entry: MistakeEntry }) {
  const router = useRouter();
  const { toast } = useToast();
  const [open, setOpen] = React.useState(false);
  const [note, setNote] = React.useState(entry.note ?? "");
  const [savingNote, setSavingNote] = React.useState(false);
  const [pending, setPending] = React.useState(false);

  const typeLabel = MISTAKE_TYPES.find((t) => t.value === entry.mistakeType)?.label ?? entry.mistakeType;
  const due = entry.nextReviewAt ? new Date(entry.nextReviewAt).getTime() <= Date.now() : true;

  const changeStatus = async (status: "revised" | "removed") => {
    setPending(true);
    const result = await updateMistakeStatus(entry.id, status);
    setPending(false);
    if (!result.ok) toast({ title: result.error, tone: "error" });
    else {
      toast({ title: result.message ?? "Updated" });
      router.refresh();
    }
  };

  const saveNote = async () => {
    setSavingNote(true);
    const result = await updateMistakeNote(entry.id, note);
    setSavingNote(false);
    if (!result.ok) toast({ title: result.error, tone: "error" });
    else toast({ title: "Note saved" });
  };

  return (
    <li className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="p-4">
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          <Badge tone="brand">{entry.subjectName}</Badge>
          {entry.chapterName ? <Badge tone="neutral">{entry.chapterName}</Badge> : null}
          <DifficultyBadge difficulty={entry.difficulty} />
          <Badge tone="danger">{typeLabel}</Badge>
          {entry.timesIncorrect > 1 ? <Badge tone="warning">Wrong {entry.timesIncorrect}×</Badge> : null}
          {due && entry.status === "active" ? <Badge tone="info">Due for review</Badge> : null}
        </div>

        <p className={cn("text-sm leading-relaxed text-fg", !open && "line-clamp-2")}>{entry.questionText}</p>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
            {open ? "Hide" : "Show"} answer
            <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} />
          </Button>
          <Link href={`/practice/question/${entry.questionId}`}>
            <Button variant="ghost" size="sm">
              Try again
            </Button>
          </Link>
          <span className="ml-auto text-xs text-fg-subtle">Last attempted {relativeTime(entry.lastAttemptedAt)}</span>
        </div>

        {open ? (
          <div className="mt-3 space-y-3 rounded-xl bg-surface-2 p-3.5">
            {entry.options.length > 0 ? (
              <ul className="space-y-1.5">
                {entry.options.map((option) => {
                  const isCorrect = entry.correctAnswer
                    .split(",")
                    .map((k) => k.trim().toUpperCase())
                    .includes(option.key);
                  return (
                    <li
                      key={option.key}
                      className={cn(
                        "flex gap-2 rounded-lg border p-2 text-sm",
                        isCorrect ? "border-success bg-emerald-50 dark:bg-emerald-500/10" : "border-line bg-surface",
                      )}
                    >
                      <span className="font-semibold">{option.key}.</span>
                      <span>{option.text}</span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-sm">
                <span className="text-fg-muted">Correct answer: </span>
                <span className="font-semibold text-success">{entry.correctAnswer}</span>
              </p>
            )}

            {entry.solution ? (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-fg-subtle">Solution</p>
                <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-fg-muted">{entry.solution}</p>
              </div>
            ) : null}

            <ExplainQuestionButton questionId={entry.questionId} label="Explain why I got this wrong" />

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-fg-subtle">
                <NotebookPen className="h-3.5 w-3.5" aria-hidden /> Your note
              </label>
              <Textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
                placeholder="What exactly went wrong, and what will you do differently?"
              />
              <Button variant="outline" size="sm" className="mt-2" onClick={() => void saveNote()} loading={savingNote}>
                Save note
              </Button>
            </div>
          </div>
        ) : null}
      </div>

      <div className="flex items-center justify-end gap-2 border-t border-line bg-surface-2 px-4 py-2.5">
        {entry.status === "active" ? (
          <Button variant="ghost" size="sm" onClick={() => void changeStatus("revised")} disabled={pending}>
            <Check className="h-4 w-4" /> Mark revised
          </Button>
        ) : (
          <Badge tone="success">Revised</Badge>
        )}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => void changeStatus("removed")}
          disabled={pending}
          className="text-danger hover:text-danger"
        >
          <Trash2 className="h-4 w-4" /> Remove
        </Button>
      </div>
    </li>
  );
}
