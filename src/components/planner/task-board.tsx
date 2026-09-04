"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, CalendarDays, Check, ListChecks, Pencil, Plus, Trash2 } from "lucide-react";
import { Button, buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { Modal, ConfirmDialog } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { createTask, deleteTask, toggleTask, updateTask } from "@/lib/actions/tasks";
import { cn } from "@/lib/utils/cn";
import { formatDate } from "@/lib/utils/format";

export type TaskRow = {
  id: string;
  title: string;
  description: string | null;
  priority: string;
  dueDate: string | null;
  estimatedMinutes: number;
  status: string;
  source: string;
  actionHref: string | null;
  subjectId: string | null;
  chapterId: string | null;
  subjectName: string | null;
  chapterName: string | null;
};

const PRIORITY_TONE: Record<string, string> = {
  high: "border-red-300 text-red-700 dark:border-red-500/40 dark:text-red-300",
  medium: "border-amber-300 text-amber-700 dark:border-amber-500/40 dark:text-amber-300",
  low: "border-slate-300 text-slate-600 dark:border-slate-600 dark:text-slate-300",
};

export function TaskBoard({
  tasks,
  taxonomy,
  filter,
  counts,
  openNew,
}: {
  tasks: TaskRow[];
  taxonomy: { subjects: { id: string; name: string }[]; chapters: { id: string; name: string; subjectId: string }[] };
  filter: string;
  counts: { open: number; done: number; overdue: number; dueToday: number };
  openNew?: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const [modal, setModal] = React.useState<null | TaskRow | "new">(openNew ? "new" : null);
  const [confirm, setConfirm] = React.useState<TaskRow | null>(null);
  const [busy, setBusy] = React.useState<string | null>(null);

  const setFilter = (value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value === "open") params.delete("filter");
    else params.set("filter", value);
    params.delete("new");
    router.push(`/planner/tasks${params.toString() ? `?${params.toString()}` : ""}`, { scroll: false });
  };

  const toggle = async (task: TaskRow) => {
    setBusy(task.id);
    const result = await toggleTask(task.id, task.status !== "done");
    setBusy(null);
    if (!result.ok) toast({ title: result.error, tone: "error" });
    else {
      if (task.status !== "done") toast({ title: "Nice — task done", tone: "success" });
      router.refresh();
    }
  };

  const today = new Date().toISOString().slice(0, 10);

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1.5">
          {[
            { value: "open", label: `Open (${counts.open})` },
            { value: "today", label: `Due today (${counts.dueToday})` },
            { value: "done", label: `Done (${counts.done})` },
            { value: "all", label: "All" },
          ].map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setFilter(item.value)}
              aria-pressed={filter === item.value}
              className={cn(
                "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                filter === item.value
                  ? "border-brand bg-brand text-white"
                  : "border-line bg-surface text-fg-muted hover:text-fg",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
        <Button className="ml-auto" onClick={() => setModal("new")}>
          <Plus className="h-4 w-4" /> New task
        </Button>
      </div>

      {counts.overdue > 0 && filter !== "done" ? (
        <Card className="mb-4 border-amber-200 bg-amber-50/60 p-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/5 dark:text-amber-200">
          {counts.overdue} {counts.overdue === 1 ? "task is" : "tasks are"} past their due date. Reschedule them rather
          than letting them pile up.
        </Card>
      ) : null}

      {tasks.length === 0 ? (
        <EmptyState
          icon={ListChecks}
          title={filter === "done" ? "Nothing completed yet" : "No tasks here"}
          description="Break the week into small, finishable jobs — 'Revise rotational motion, 20 questions' beats 'study physics'."
          action={
            <Button onClick={() => setModal("new")}>
              <Plus className="h-4 w-4" /> Add a task
            </Button>
          }
        />
      ) : (
        <ul className="space-y-2">
          {tasks.map((task) => {
            const overdue = task.status !== "done" && task.dueDate && task.dueDate < today;
            return (
              <li key={task.id}>
                <Card className={cn("flex items-start gap-3 p-3.5", task.status === "done" && "opacity-70")}>
                  <button
                    type="button"
                    onClick={() => void toggle(task)}
                    disabled={busy === task.id}
                    aria-pressed={task.status === "done"}
                    aria-label={task.status === "done" ? "Mark as not done" : "Mark as done"}
                    className={cn(
                      "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors",
                      task.status === "done"
                        ? "border-brand bg-brand text-white"
                        : "border-line-strong hover:border-brand",
                    )}
                  >
                    {task.status === "done" ? <Check className="h-3.5 w-3.5" /> : null}
                  </button>

                  <div className="min-w-0 flex-1">
                    <p className={cn("text-sm font-medium text-fg", task.status === "done" && "line-through")}>
                      {task.title}
                    </p>
                    {task.description ? (
                      <p className="mt-0.5 line-clamp-2 text-xs text-fg-muted">{task.description}</p>
                    ) : null}
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <span
                        className={cn(
                          "rounded-full border px-2 py-0.5 text-[11px] font-medium capitalize",
                          PRIORITY_TONE[task.priority] ?? PRIORITY_TONE.low,
                        )}
                      >
                        {task.priority}
                      </span>
                      {task.subjectName ? <Badge tone="brand">{task.subjectName}</Badge> : null}
                      {task.chapterName ? <Badge tone="neutral">{task.chapterName}</Badge> : null}
                      {task.dueDate ? (
                        <span className={cn("text-[11px]", overdue ? "font-medium text-danger" : "text-fg-subtle")}>
                          <CalendarDays className="mr-1 inline h-3 w-3" aria-hidden />
                          {overdue ? "Overdue · " : ""}
                          {formatDate(task.dueDate)}
                        </span>
                      ) : null}
                      <span className="text-[11px] text-fg-subtle">{task.estimatedMinutes} min</span>
                      {task.source !== "manual" ? <Badge tone="outline">{task.source}</Badge> : null}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-0.5">
                    {task.actionHref ? (
                      <Link
                        href={task.actionHref}
                        className={buttonStyles({ variant: "ghost", size: "sm" })}
                        title="Open the linked activity"
                      >
                        Start <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    ) : null}
                    <Button variant="ghost" size="icon-sm" aria-label="Edit task" onClick={() => setModal(task)}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon-sm" aria-label="Delete task" onClick={() => setConfirm(task)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      <TaskModal
        state={modal}
        taxonomy={taxonomy}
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
        title="Delete this task?"
        confirmLabel="Delete"
        message="This cannot be undone."
        onConfirm={async () => {
          if (!confirm) return;
          const result = await deleteTask(confirm.id);
          setConfirm(null);
          if (!result.ok) toast({ title: result.error, tone: "error" });
          else {
            toast({ title: "Task deleted" });
            router.refresh();
          }
        }}
      />
    </>
  );
}

function TaskModal({
  state,
  taxonomy,
  onClose,
  onSaved,
}: {
  state: null | TaskRow | "new";
  taxonomy: { subjects: { id: string; name: string }[]; chapters: { id: string; name: string; subjectId: string }[] };
  onClose: () => void;
  onSaved: () => void;
}) {
  const { toast } = useToast();
  const task = state === "new" || state === null ? null : state;
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [priority, setPriority] = React.useState("medium");
  const [dueDate, setDueDate] = React.useState("");
  const [estimatedMinutes, setEstimatedMinutes] = React.useState(30);
  const [subjectId, setSubjectId] = React.useState("");
  const [chapterId, setChapterId] = React.useState("");
  const [pending, setPending] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});

  React.useEffect(() => {
    setTitle(task?.title ?? "");
    setDescription(task?.description ?? "");
    setPriority(task?.priority ?? "medium");
    setDueDate(task?.dueDate ?? new Date().toISOString().slice(0, 10));
    setEstimatedMinutes(task?.estimatedMinutes ?? 30);
    setSubjectId(task?.subjectId ?? "");
    setChapterId(task?.chapterId ?? "");
    setErrors({});
  }, [task, state]);

  const chapters = subjectId ? taxonomy.chapters.filter((chapter) => chapter.subjectId === subjectId) : taxonomy.chapters;

  const save = async () => {
    setPending(true);
    const payload = {
      title,
      description,
      priority: priority as "low" | "medium" | "high",
      dueDate: dueDate || null,
      estimatedMinutes,
      subjectId: subjectId || null,
      chapterId: chapterId || null,
    };
    const result = task ? await updateTask(task.id, payload) : await createTask(payload);
    setPending(false);
    if (!result.ok) {
      setErrors(result.fieldErrors ?? {});
      toast({ title: result.error, tone: "error" });
      return;
    }
    toast({ title: task ? "Task updated" : "Task added" });
    onSaved();
  };

  return (
    <Modal
      open={state !== null}
      onClose={onClose}
      title={task ? "Edit task" : "New task"}
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => void save()} loading={pending} disabled={!title.trim()}>
            {task ? "Save changes" : "Add task"}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Task" error={errors.title}>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. 20 questions on rotational motion"
            data-autofocus
          />
        </Field>
        <Field label="Notes" hint="Optional">
          <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Priority">
            <Select value={priority} onChange={(e) => setPriority(e.target.value)}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </Select>
          </Field>
          <Field label="Due date">
            <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </Field>
          <Field label="Estimated minutes">
            <Input
              type="number"
              min={5}
              max={600}
              step={5}
              value={estimatedMinutes}
              onChange={(e) => setEstimatedMinutes(Math.max(5, Math.min(600, Number(e.target.value) || 5)))}
            />
          </Field>
          <Field label="Subject">
            <Select
              value={subjectId}
              onChange={(e) => {
                setSubjectId(e.target.value);
                setChapterId("");
              }}
            >
              <option value="">No subject</option>
              {taxonomy.subjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Chapter" className="sm:col-span-2">
            <Select value={chapterId} onChange={(e) => setChapterId(e.target.value)}>
              <option value="">No chapter</option>
              {chapters.map((chapter) => (
                <option key={chapter.id} value={chapter.id}>
                  {chapter.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </div>
    </Modal>
  );
}
