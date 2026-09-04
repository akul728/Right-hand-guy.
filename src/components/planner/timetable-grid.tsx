"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Copy, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/input";
import { Modal, ConfirmDialog } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { copyDayToWeek, deleteTimetableBlock, saveTimetableBlock } from "@/lib/actions/planner";
import { cn } from "@/lib/utils/cn";
import { minutesToTimeLabel } from "@/lib/utils/format";

export type BlockRow = {
  id: string;
  dayOfWeek: number;
  startMinute: number;
  endMinute: number;
  kind: string;
  label: string | null;
  task: string | null;
  priority: string;
  subjectId: string | null;
  subjectName: string | null;
  subjectCode: string | null;
};

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DAY_LONG = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

const KIND_STYLE: Record<string, string> = {
  study: "border-indigo-300 bg-indigo-50 text-indigo-900 dark:border-indigo-500/40 dark:bg-indigo-500/15 dark:text-indigo-100",
  school: "border-sky-300 bg-sky-50 text-sky-900 dark:border-sky-500/40 dark:bg-sky-500/15 dark:text-sky-100",
  coaching: "border-violet-300 bg-violet-50 text-violet-900 dark:border-violet-500/40 dark:bg-violet-500/15 dark:text-violet-100",
  sleep: "border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200",
  break: "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-100",
  other: "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-100",
};

const START_HOUR = 5;
const END_HOUR = 24;
const PIXELS_PER_MINUTE = 0.9;

export function TimetableGrid({
  blocks,
  subjects,
}: {
  blocks: BlockRow[];
  subjects: { id: string; name: string }[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [modal, setModal] = React.useState<null | BlockRow | { day: number; start: number }>(null);
  const [confirm, setConfirm] = React.useState<BlockRow | null>(null);
  const [copying, setCopying] = React.useState(false);
  const todayIndex = (new Date().getDay() + 6) % 7;
  const [mobileDay, setMobileDay] = React.useState(todayIndex);

  const hours = Array.from({ length: END_HOUR - START_HOUR }, (_, i) => START_HOUR + i);
  const gridHeight = (END_HOUR - START_HOUR) * 60 * PIXELS_PER_MINUTE;

  const studyMinutesPerDay = DAYS.map((_, day) =>
    blocks
      .filter((block) => block.dayOfWeek === day && (block.kind === "study" || block.kind === "coaching"))
      .reduce((sum, block) => sum + (block.endMinute - block.startMinute), 0),
  );

  const copyDay = async (day: number) => {
    setCopying(true);
    const result = await copyDayToWeek(day);
    setCopying(false);
    if (!result.ok) toast({ title: result.error, tone: "error" });
    else {
      toast({ title: result.message ?? "Copied" });
      router.refresh();
    }
  };

  const renderBlock = (block: BlockRow, compact = false) => (
    <button
      key={block.id}
      type="button"
      onClick={() => setModal(block)}
      className={cn(
        "absolute inset-x-0.5 overflow-hidden rounded-lg border px-1.5 py-1 text-left text-[11px] leading-tight transition-shadow hover:shadow-[var(--shadow-card)]",
        KIND_STYLE[block.kind] ?? KIND_STYLE.other,
      )}
      style={{
        top: (block.startMinute - START_HOUR * 60) * PIXELS_PER_MINUTE,
        height: Math.max(18, (block.endMinute - block.startMinute) * PIXELS_PER_MINUTE - 2),
      }}
    >
      <span className="block truncate font-semibold">
        {block.label ?? block.subjectName ?? block.kind}
      </span>
      {!compact ? (
        <span className="block truncate opacity-80">
          {minutesToTimeLabel(block.startMinute)}–{minutesToTimeLabel(block.endMinute)}
        </span>
      ) : null}
      {block.task ? <span className="block truncate opacity-80">{block.task}</span> : null}
    </button>
  );

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button onClick={() => setModal({ day: todayIndex, start: 16 * 60 })}>
          <Plus className="h-4 w-4" /> Add block
        </Button>
        <Button variant="outline" loading={copying} onClick={() => void copyDay(mobileDay)}>
          <Copy className="h-4 w-4" /> Copy {DAY_LONG[mobileDay]} to weekdays
        </Button>
        <p className="ml-auto text-xs text-fg-muted">
          Weekly study time planned:{" "}
          <span className="font-semibold text-fg">
            {Math.round(studyMinutesPerDay.reduce((a, b) => a + b, 0) / 60)}h
          </span>
        </p>
      </div>

      {/* Desktop week grid */}
      <Card className="hidden overflow-x-auto p-3 lg:block">
        <div className="flex min-w-[820px]">
          <div className="w-14 shrink-0">
            <div className="h-8" />
            <div className="relative" style={{ height: gridHeight }}>
              {hours.map((hour) => (
                <div
                  key={hour}
                  className="absolute -translate-y-1/2 text-[11px] text-fg-subtle"
                  style={{ top: (hour - START_HOUR) * 60 * PIXELS_PER_MINUTE }}
                >
                  {String(hour % 24).padStart(2, "0")}:00
                </div>
              ))}
            </div>
          </div>

          {DAYS.map((day, index) => (
            <div key={day} className="min-w-0 flex-1">
              <div
                className={cn(
                  "flex h-8 items-center justify-center rounded-t-lg text-xs font-semibold",
                  index === todayIndex ? "bg-brand-soft text-brand" : "text-fg-muted",
                )}
              >
                {day}
                <span className="ml-1.5 font-normal text-fg-subtle">
                  {Math.round(studyMinutesPerDay[index] / 60) || 0}h
                </span>
              </div>
              <div
                className="relative border-l border-line"
                style={{ height: gridHeight }}
                onDoubleClick={(event) => {
                  const rect = event.currentTarget.getBoundingClientRect();
                  const offset = event.clientY - rect.top;
                  const minute = Math.round((offset / PIXELS_PER_MINUTE + START_HOUR * 60) / 15) * 15;
                  setModal({ day: index, start: Math.min(1425, Math.max(0, minute)) });
                }}
              >
                {hours.map((hour) => (
                  <div
                    key={hour}
                    className="absolute inset-x-0 border-t border-line/70"
                    style={{ top: (hour - START_HOUR) * 60 * PIXELS_PER_MINUTE }}
                  />
                ))}
                {blocks.filter((block) => block.dayOfWeek === index).map((block) => renderBlock(block, true))}
              </div>
            </div>
          ))}
        </div>
        <p className="mt-2 text-center text-[11px] text-fg-subtle">Double-click an empty slot to add a block.</p>
      </Card>

      {/* Mobile single-day view */}
      <div className="lg:hidden">
        <div className="no-scrollbar mb-3 flex gap-1.5 overflow-x-auto">
          {DAYS.map((day, index) => (
            <button
              key={day}
              type="button"
              onClick={() => setMobileDay(index)}
              aria-pressed={mobileDay === index}
              className={cn(
                "shrink-0 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors",
                mobileDay === index
                  ? "border-brand bg-brand text-white"
                  : "border-line bg-surface text-fg-muted hover:text-fg",
              )}
            >
              {day}
            </button>
          ))}
        </div>
        <Card className="p-3">
          <div className="flex">
            <div className="w-14 shrink-0">
              <div className="relative" style={{ height: gridHeight }}>
                {hours.map((hour) => (
                  <div
                    key={hour}
                    className="absolute -translate-y-1/2 text-[11px] text-fg-subtle"
                    style={{ top: (hour - START_HOUR) * 60 * PIXELS_PER_MINUTE }}
                  >
                    {String(hour % 24).padStart(2, "0")}:00
                  </div>
                ))}
              </div>
            </div>
            <div className="relative flex-1 border-l border-line" style={{ height: gridHeight }}>
              {hours.map((hour) => (
                <div
                  key={hour}
                  className="absolute inset-x-0 border-t border-line/70"
                  style={{ top: (hour - START_HOUR) * 60 * PIXELS_PER_MINUTE }}
                />
              ))}
              {blocks.filter((block) => block.dayOfWeek === mobileDay).map((block) => renderBlock(block))}
            </div>
          </div>
        </Card>
      </div>

      <BlockModal
        state={modal}
        subjects={subjects}
        onClose={() => setModal(null)}
        onDelete={(block) => {
          setModal(null);
          setConfirm(block);
        }}
        onSaved={() => {
          setModal(null);
          router.refresh();
        }}
      />

      <ConfirmDialog
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        destructive
        title="Remove this block?"
        confirmLabel="Remove"
        message="It disappears from your weekly timetable."
        onConfirm={async () => {
          if (!confirm) return;
          const result = await deleteTimetableBlock(confirm.id);
          setConfirm(null);
          if (!result.ok) toast({ title: result.error, tone: "error" });
          else {
            toast({ title: "Block removed" });
            router.refresh();
          }
        }}
      />
    </>
  );
}

function BlockModal({
  state,
  subjects,
  onClose,
  onSaved,
  onDelete,
}: {
  state: null | BlockRow | { day: number; start: number };
  subjects: { id: string; name: string }[];
  onClose: () => void;
  onSaved: () => void;
  onDelete: (block: BlockRow) => void;
}) {
  const { toast } = useToast();
  const existing = state && "id" in state ? (state as BlockRow) : null;

  const [day, setDay] = React.useState(0);
  const [start, setStart] = React.useState("16:00");
  const [end, setEnd] = React.useState("17:00");
  const [kind, setKind] = React.useState("study");
  const [label, setLabel] = React.useState("");
  const [subjectId, setSubjectId] = React.useState("");
  const [task, setTask] = React.useState("");
  const [pending, setPending] = React.useState(false);

  React.useEffect(() => {
    if (!state) return;
    if (existing) {
      setDay(existing.dayOfWeek);
      setStart(minutesToTime(existing.startMinute));
      setEnd(minutesToTime(existing.endMinute));
      setKind(existing.kind);
      setLabel(existing.label ?? "");
      setSubjectId(existing.subjectId ?? "");
      setTask(existing.task ?? "");
    } else {
      const fresh = state as { day: number; start: number };
      setDay(fresh.day);
      setStart(minutesToTime(fresh.start));
      setEnd(minutesToTime(Math.min(1440, fresh.start + 60)));
      setKind("study");
      setLabel("");
      setSubjectId("");
      setTask("");
    }
  }, [state, existing]);

  const save = async () => {
    setPending(true);
    const result = await saveTimetableBlock({
      id: existing?.id,
      dayOfWeek: day,
      startMinute: timeToMinutes(start),
      endMinute: timeToMinutes(end),
      kind: kind as "study" | "school" | "coaching" | "sleep" | "break" | "other",
      label: label || null,
      subjectId: subjectId || null,
      task: task || null,
    });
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
      title={existing ? "Edit block" : "New block"}
      size="sm"
      footer={
        <>
          {existing ? (
            <Button variant="ghost" className="mr-auto text-danger" onClick={() => onDelete(existing)}>
              <Trash2 className="h-4 w-4" /> Delete
            </Button>
          ) : null}
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => void save()} loading={pending}>
            Save block
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Day">
          <Select value={String(day)} onChange={(e) => setDay(Number(e.target.value))}>
            {DAY_LONG.map((name, index) => (
              <option key={name} value={index}>
                {name}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Start">
            <Input type="time" value={start} onChange={(e) => setStart(e.target.value)} step={300} />
          </Field>
          <Field label="End">
            <Input type="time" value={end} onChange={(e) => setEnd(e.target.value)} step={300} />
          </Field>
        </div>
        <Field label="Type">
          <Select value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="study">Self study</option>
            <option value="school">School</option>
            <option value="coaching">Coaching</option>
            <option value="break">Break</option>
            <option value="sleep">Sleep</option>
            <option value="other">Other</option>
          </Select>
        </Field>
        <Field label="Label" hint="Optional — e.g. 'Physics revision'">
          <Input value={label} onChange={(e) => setLabel(e.target.value)} />
        </Field>
        <Field label="Subject">
          <Select value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
            <option value="">No subject</option>
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="What exactly?" hint="Optional — the specific task for this slot">
          <Input value={task} onChange={(e) => setTask(e.target.value)} placeholder="e.g. 15 questions on SHM" />
        </Field>
      </div>
    </Modal>
  );
}

function minutesToTime(minutes: number) {
  const clamped = Math.max(0, Math.min(1439, minutes));
  return `${String(Math.floor(clamped / 60)).padStart(2, "0")}:${String(clamped % 60).padStart(2, "0")}`;
}

function timeToMinutes(value: string) {
  const [hours, minutes] = value.split(":").map(Number);
  return (hours || 0) * 60 + (minutes || 0);
}
