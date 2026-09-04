"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Select } from "@/components/ui/input";
import { Modal, ConfirmDialog } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { deleteExam, saveExam } from "@/lib/actions/planner";
import { cn } from "@/lib/utils/cn";
import { formatDate } from "@/lib/utils/format";

export type ExamRow = {
  id: string;
  name: string;
  examDate: Date | string;
  target: string | null;
  isPrimary: boolean;
  color: string;
};

const RING_COLOR: Record<string, string> = {
  indigo: "text-indigo-500",
  emerald: "text-emerald-500",
  amber: "text-amber-500",
  rose: "text-rose-500",
  sky: "text-sky-500",
  violet: "text-violet-500",
};

function daysUntil(date: Date | string) {
  return Math.ceil((new Date(date).getTime() - Date.now()) / 86_400_000);
}

export function ExamCountdowns({ exams }: { exams: ExamRow[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [modal, setModal] = React.useState<null | ExamRow | "new">(null);
  const [confirm, setConfirm] = React.useState<ExamRow | null>(null);

  const upcoming = exams.filter((exam) => daysUntil(exam.examDate) >= 0);
  const past = exams.filter((exam) => daysUntil(exam.examDate) < 0);

  return (
    <>
      <div className="mb-4 flex justify-end">
        <Button onClick={() => setModal("new")}>
          <Plus className="h-4 w-4" /> Add exam
        </Button>
      </div>

      {exams.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title="No exams added"
          description="Add your exam date and every plan, countdown and recommendation starts working backwards from it."
          action={
            <Button onClick={() => setModal("new")}>
              <Plus className="h-4 w-4" /> Add your exam
            </Button>
          }
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {upcoming.map((exam) => {
            const days = daysUntil(exam.examDate);
            const weeks = Math.floor(days / 7);
            return (
              <Card key={exam.id} className="p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 truncate text-sm font-semibold">
                      {exam.isPrimary ? <Star className="h-3.5 w-3.5 fill-current text-amber-500" aria-hidden /> : null}
                      {exam.name}
                    </p>
                    <p className="text-xs text-fg-muted">{formatDate(exam.examDate, true)}</p>
                  </div>
                  <div className="flex shrink-0 gap-0.5">
                    <Button variant="ghost" size="icon-sm" aria-label="Edit exam" onClick={() => setModal(exam)}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon-sm" aria-label="Delete exam" onClick={() => setConfirm(exam)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                <p className={cn("mt-4 text-4xl font-semibold tabular-nums", RING_COLOR[exam.color] ?? RING_COLOR.indigo)}>
                  {days}
                </p>
                <p className="text-xs text-fg-muted">
                  {days === 0 ? "Today" : days === 1 ? "day to go" : "days to go"}
                  {weeks > 0 ? ` · about ${weeks} ${weeks === 1 ? "week" : "weeks"}` : ""}
                </p>

                {exam.target ? (
                  <Badge tone="brand" className="mt-3">
                    Target: {exam.target}
                  </Badge>
                ) : null}
              </Card>
            );
          })}

          {past.map((exam) => (
            <Card key={exam.id} className="p-5 opacity-60">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{exam.name}</p>
                  <p className="text-xs text-fg-muted">{formatDate(exam.examDate, true)}</p>
                </div>
                <Button variant="ghost" size="icon-sm" aria-label="Delete exam" onClick={() => setConfirm(exam)}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
              <Badge tone="neutral" className="mt-3">
                Past
              </Badge>
            </Card>
          ))}
        </div>
      )}

      <ExamModal
        state={modal}
        onClose={() => setModal(null)}
        onSaved={() => {
          setModal(null);
          router.refresh();
        }}
      />

      <ConfirmDialog
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        destructive
        title="Remove this exam?"
        confirmLabel="Remove"
        message="Countdowns and plans that reference it will stop showing."
        onConfirm={async () => {
          if (!confirm) return;
          const result = await deleteExam(confirm.id);
          setConfirm(null);
          if (!result.ok) toast({ title: result.error, tone: "error" });
          else {
            toast({ title: "Exam removed" });
            router.refresh();
          }
        }}
      />
    </>
  );
}

function ExamModal({
  state,
  onClose,
  onSaved,
}: {
  state: null | ExamRow | "new";
  onClose: () => void;
  onSaved: () => void;
}) {
  const { toast } = useToast();
  const exam = state === "new" || state === null ? null : state;
  const [name, setName] = React.useState("");
  const [date, setDate] = React.useState("");
  const [target, setTarget] = React.useState("");
  const [isPrimary, setIsPrimary] = React.useState(false);
  const [color, setColor] = React.useState("indigo");
  const [pending, setPending] = React.useState(false);

  React.useEffect(() => {
    setName(exam?.name ?? "");
    setDate(exam ? new Date(exam.examDate).toISOString().slice(0, 10) : "");
    setTarget(exam?.target ?? "");
    setIsPrimary(exam?.isPrimary ?? false);
    setColor(exam?.color ?? "indigo");
  }, [exam, state]);

  const save = async () => {
    setPending(true);
    const result = await saveExam({ id: exam?.id, name, examDate: date, target, isPrimary, color });
    setPending(false);
    if (!result.ok) toast({ title: result.error, tone: "error" });
    else {
      toast({ title: result.message ?? "Saved" });
      onSaved();
    }
  };

  return (
    <Modal
      open={state !== null}
      onClose={onClose}
      title={exam ? "Edit exam" : "Add exam"}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => void save()} loading={pending} disabled={!name.trim() || !date}>
            Save exam
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Exam name">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. JEE Main Session 1" />
        </Field>
        <Field label="Date">
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="Target" hint="Optional — score, percentile or rank you are aiming at">
          <Input value={target} onChange={(e) => setTarget(e.target.value)} placeholder="e.g. 250+ marks" />
        </Field>
        <Field label="Colour">
          <Select value={color} onChange={(e) => setColor(e.target.value)}>
            {Object.keys(RING_COLOR).map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </Select>
        </Field>
        <label className="flex items-center gap-2 text-sm text-fg-muted">
          <input
            type="checkbox"
            checked={isPrimary}
            onChange={(e) => setIsPrimary(e.target.checked)}
            className="h-4 w-4 rounded border-line accent-[var(--brand)]"
          />
          This is my main target exam
        </label>
      </div>
    </Modal>
  );
}
