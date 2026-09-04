"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Flag, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { Modal, ConfirmDialog } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { deleteQuestion, setQuestionActive, updateQuestion } from "@/lib/actions/admin";
import { cn } from "@/lib/utils/cn";

export type AdminQuestionRow = {
  id: string;
  questionText: string;
  correctAnswer: string;
  solution: string | null;
  difficulty: string;
  questionType: string;
  sourceType: string;
  source: string | null;
  year: number | null;
  isActive: boolean;
  subjectName: string;
  subjectCode: string;
  chapterName: string | null;
  attempts: number;
  reports: number;
};

export function QuestionManager({ rows }: { rows: AdminQuestionRow[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [editing, setEditing] = React.useState<AdminQuestionRow | null>(null);
  const [confirm, setConfirm] = React.useState<AdminQuestionRow | null>(null);
  const [busy, setBusy] = React.useState<string | null>(null);

  const toggleActive = async (row: AdminQuestionRow) => {
    setBusy(row.id);
    const result = await setQuestionActive(row.id, !row.isActive);
    setBusy(null);
    if (!result.ok) toast({ title: result.error, tone: "error" });
    else {
      toast({ title: result.message ?? "Updated" });
      router.refresh();
    }
  };

  return (
    <>
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b border-line bg-surface-2 text-left text-xs uppercase tracking-wide text-fg-subtle">
              <tr>
                <th className="p-3 font-semibold">Question</th>
                <th className="p-3 font-semibold">Subject</th>
                <th className="p-3 text-center font-semibold">Attempts</th>
                <th className="p-3 text-center font-semibold">Status</th>
                <th className="p-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b border-line last:border-0 hover:bg-surface-2">
                  <td className="max-w-md p-3">
                    <p className={cn("line-clamp-2 font-medium", !row.isActive && "text-fg-muted line-through")}>
                      {row.questionText}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <Badge tone="neutral" className="capitalize">
                        {row.difficulty}
                      </Badge>
                      <Badge tone="outline">{row.questionType}</Badge>
                      {row.sourceType === "demo" ? <Badge tone="warning">Demo</Badge> : null}
                      {row.year ? <Badge tone="brand">{row.year}</Badge> : null}
                      {row.reports > 0 ? (
                        <Badge tone="danger">
                          <Flag className="mr-1 inline h-3 w-3" />
                          {row.reports}
                        </Badge>
                      ) : null}
                    </div>
                  </td>
                  <td className="p-3 text-xs text-fg-muted">
                    {row.subjectName}
                    {row.chapterName ? <span className="block text-fg-subtle">{row.chapterName}</span> : null}
                  </td>
                  <td className="p-3 text-center tabular-nums text-fg-muted">{row.attempts}</td>
                  <td className="p-3 text-center">
                    <Badge tone={row.isActive ? "success" : "neutral"}>{row.isActive ? "Live" : "Hidden"}</Badge>
                  </td>
                  <td className="p-3">
                    <div className="flex justify-end gap-0.5">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={row.isActive ? "Hide question" : "Activate question"}
                        disabled={busy === row.id}
                        onClick={() => void toggleActive(row)}
                      >
                        <Check className={cn("h-3.5 w-3.5", row.isActive && "text-success")} />
                      </Button>
                      <Button variant="ghost" size="icon-sm" aria-label="Edit question" onClick={() => setEditing(row)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon-sm" aria-label="Delete question" onClick={() => setConfirm(row)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <EditModal
        row={editing}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          router.refresh();
        }}
      />

      <ConfirmDialog
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        destructive
        title="Delete this question?"
        confirmLabel="Delete"
        message={
          confirm && confirm.attempts > 0
            ? `It has ${confirm.attempts} recorded attempts, which will be deleted with it. Hiding it is usually the better option.`
            : "This cannot be undone."
        }
        onConfirm={async () => {
          if (!confirm) return;
          const result = await deleteQuestion(confirm.id);
          setConfirm(null);
          if (!result.ok) toast({ title: result.error, tone: "error" });
          else {
            toast({ title: "Question deleted" });
            router.refresh();
          }
        }}
      />
    </>
  );
}

function EditModal({
  row,
  onClose,
  onSaved,
}: {
  row: AdminQuestionRow | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { toast } = useToast();
  const [questionText, setQuestionText] = React.useState("");
  const [correctAnswer, setCorrectAnswer] = React.useState("");
  const [solution, setSolution] = React.useState("");
  const [difficulty, setDifficulty] = React.useState("medium");
  const [isActive, setIsActive] = React.useState(true);
  const [pending, setPending] = React.useState(false);

  React.useEffect(() => {
    setQuestionText(row?.questionText ?? "");
    setCorrectAnswer(row?.correctAnswer ?? "");
    setSolution(row?.solution ?? "");
    setDifficulty(row?.difficulty ?? "medium");
    setIsActive(row?.isActive ?? true);
  }, [row]);

  const save = async () => {
    if (!row) return;
    setPending(true);
    const result = await updateQuestion({
      id: row.id,
      questionText,
      correctAnswer,
      solution,
      difficulty: difficulty as "easy" | "medium" | "hard",
      isActive,
    });
    setPending(false);
    if (!result.ok) toast({ title: result.error, tone: "error" });
    else {
      toast({ title: "Question updated" });
      onSaved();
    }
  };

  return (
    <Modal
      open={Boolean(row)}
      onClose={onClose}
      title="Edit question"
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => void save()} loading={pending} disabled={questionText.trim().length < 5}>
            Save changes
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Question text">
          <Textarea value={questionText} onChange={(e) => setQuestionText(e.target.value)} rows={4} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Correct answer" hint="Option letter(s) for MCQs, the value for numericals">
            <Input value={correctAnswer} onChange={(e) => setCorrectAnswer(e.target.value)} />
          </Field>
          <Field label="Difficulty">
            <Select value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </Select>
          </Field>
        </div>
        <Field label="Solution">
          <Textarea value={solution} onChange={(e) => setSolution(e.target.value)} rows={5} />
        </Field>
        <label className="flex items-center gap-2 text-sm text-fg-muted">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="h-4 w-4 rounded border-line accent-[var(--brand)]"
          />
          Live in the practice bank
        </label>
      </div>
    </Modal>
  );
}
