"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Flame, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/input";
import { Modal, ConfirmDialog } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { deleteHabit, saveHabit, toggleHabitEntry } from "@/lib/actions/planner";
import { cn } from "@/lib/utils/cn";

export type HabitRow = {
  id: string;
  key: string;
  name: string;
  color: string;
  icon: string;
  targetPerWeek: number;
  completedDates: string[];
  completedCount: number;
  last7: number;
  streak: number;
};

const DOT_COLOR: Record<string, string> = {
  indigo: "bg-indigo-500",
  emerald: "bg-emerald-500",
  amber: "bg-amber-500",
  sky: "bg-sky-500",
  rose: "bg-rose-500",
  violet: "bg-violet-500",
};

export function HabitTracker({ habits, dates }: { habits: HabitRow[]; dates: string[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [modal, setModal] = React.useState<null | HabitRow | "new">(null);
  const [confirm, setConfirm] = React.useState<HabitRow | null>(null);
  const [optimistic, setOptimistic] = React.useState<Record<string, boolean>>({});
  const today = new Date().toISOString().slice(0, 10);

  const isDone = (habit: HabitRow, date: string) => {
    const key = `${habit.id}|${date}`;
    if (key in optimistic) return optimistic[key];
    return habit.completedDates.includes(date);
  };

  const toggle = async (habit: HabitRow, date: string) => {
    if (date > today) return;
    const key = `${habit.id}|${date}`;
    const next = !isDone(habit, date);
    setOptimistic((prev) => ({ ...prev, [key]: next }));
    const result = await toggleHabitEntry(habit.id, date);
    if (!result.ok) {
      setOptimistic((prev) => ({ ...prev, [key]: !next }));
      toast({ title: result.error, tone: "error" });
      return;
    }
    router.refresh();
  };

  const weekDates = dates.slice(-7);

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-2">
        <p className="text-sm text-fg-muted">
          Consistency beats intensity — the goal is showing up, not marathon days.
        </p>
        <Button onClick={() => setModal("new")}>
          <Plus className="h-4 w-4" /> New habit
        </Button>
      </div>

      {habits.length === 0 ? (
        <EmptyState
          icon={Check}
          title="No habits tracked yet"
          description="Pick two or three that actually move the needle — daily questions, revision, sleep on time."
          action={
            <Button onClick={() => setModal("new")}>
              <Plus className="h-4 w-4" /> Add a habit
            </Button>
          }
        />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {habits.map((habit) => {
              const weekDone = weekDates.filter((date) => isDone(habit, date)).length;
              const pct = Math.min(100, Math.round((weekDone / habit.targetPerWeek) * 100));
              return (
                <Card key={habit.id} className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className={cn("h-2.5 w-2.5 rounded-full", DOT_COLOR[habit.color] ?? DOT_COLOR.indigo)} />
                      <p className="truncate text-sm font-semibold">{habit.name}</p>
                    </div>
                    <div className="flex shrink-0 gap-0.5">
                      <Button variant="ghost" size="icon-sm" aria-label="Edit habit" onClick={() => setModal(habit)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon-sm" aria-label="Delete habit" onClick={() => setConfirm(habit)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center gap-1.5">
                    {weekDates.map((date) => {
                      const done = isDone(habit, date);
                      const isToday = date === today;
                      return (
                        <button
                          key={date}
                          type="button"
                          onClick={() => void toggle(habit, date)}
                          aria-pressed={done}
                          aria-label={`${habit.name} on ${date}`}
                          className={cn(
                            "flex h-9 flex-1 items-center justify-center rounded-lg border text-[11px] font-medium transition-colors",
                            done
                              ? "border-transparent bg-brand text-white"
                              : "border-line bg-surface text-fg-subtle hover:border-line-strong",
                            isToday && !done && "ring-1 ring-[var(--ring)]",
                          )}
                        >
                          {new Date(date).toLocaleDateString(undefined, { weekday: "narrow" })}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-3 flex items-center justify-between text-xs">
                    <span className="text-fg-muted">
                      {weekDone}/{habit.targetPerWeek} this week
                    </span>
                    {habit.streak > 0 ? (
                      <span className="inline-flex items-center gap-1 font-medium text-amber-600 dark:text-amber-400">
                        <Flame className="h-3.5 w-3.5" aria-hidden /> {habit.streak} day streak
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-3">
                    <div
                      className={cn("h-full rounded-full", DOT_COLOR[habit.color] ?? DOT_COLOR.indigo)}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </Card>
              );
            })}
          </div>

          <Card className="mt-5 overflow-x-auto p-4">
            <p className="mb-3 text-sm font-semibold">Last 4 weeks</p>
            <div className="min-w-[640px]">
              {habits.map((habit) => (
                <div key={habit.id} className="mb-2 flex items-center gap-2">
                  <span className="w-32 shrink-0 truncate text-xs text-fg-muted">{habit.name}</span>
                  <div className="flex flex-1 gap-1">
                    {dates.map((date) => (
                      <button
                        key={date}
                        type="button"
                        title={`${habit.name} · ${date}`}
                        onClick={() => void toggle(habit, date)}
                        className={cn(
                          "h-4 flex-1 rounded-sm transition-colors",
                          isDone(habit, date)
                            ? DOT_COLOR[habit.color] ?? DOT_COLOR.indigo
                            : "bg-surface-3 hover:bg-line",
                        )}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </>
      )}

      <HabitModal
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
        title="Delete this habit?"
        confirmLabel="Delete"
        message="Its history is deleted too."
        onConfirm={async () => {
          if (!confirm) return;
          const result = await deleteHabit(confirm.id);
          setConfirm(null);
          if (!result.ok) toast({ title: result.error, tone: "error" });
          else {
            toast({ title: "Habit removed" });
            router.refresh();
          }
        }}
      />
    </>
  );
}

function HabitModal({
  state,
  onClose,
  onSaved,
}: {
  state: null | HabitRow | "new";
  onClose: () => void;
  onSaved: () => void;
}) {
  const { toast } = useToast();
  const habit = state === "new" || state === null ? null : state;
  const [name, setName] = React.useState("");
  const [targetPerWeek, setTargetPerWeek] = React.useState(5);
  const [color, setColor] = React.useState("indigo");
  const [pending, setPending] = React.useState(false);

  React.useEffect(() => {
    setName(habit?.name ?? "");
    setTargetPerWeek(habit?.targetPerWeek ?? 5);
    setColor(habit?.color ?? "indigo");
  }, [habit, state]);

  const save = async () => {
    setPending(true);
    const result = await saveHabit({ id: habit?.id, name, targetPerWeek, color });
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
      title={habit ? "Edit habit" : "New habit"}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => void save()} loading={pending} disabled={!name.trim()}>
            Save habit
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Habit">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Revise yesterday's mistakes" />
        </Field>
        <Field label="Target per week" hint="Between 1 and 7 — pick something you can actually sustain.">
          <Select value={String(targetPerWeek)} onChange={(e) => setTargetPerWeek(Number(e.target.value))}>
            {[1, 2, 3, 4, 5, 6, 7].map((value) => (
              <option key={value} value={value}>
                {value} {value === 1 ? "day" : "days"}
              </option>
            ))}
          </Select>
        </Field>
        <div>
          <p className="mb-1.5 text-sm font-medium">Colour</p>
          <div className="flex gap-2">
            {Object.entries(DOT_COLOR).map(([value, className]) => (
              <button
                key={value}
                type="button"
                aria-label={value}
                aria-pressed={color === value}
                onClick={() => setColor(value)}
                className={cn(
                  "h-7 w-7 rounded-full ring-offset-2 ring-offset-[var(--surface)] transition-all",
                  className,
                  color === value && "ring-2 ring-[var(--ring)]",
                )}
              />
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}
