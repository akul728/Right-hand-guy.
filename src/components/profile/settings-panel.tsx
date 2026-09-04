"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, KeyRound, Loader2, Monitor, Moon, Save, Sun, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, SectionHeading } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { useTheme } from "@/components/theme-provider";
import {
  changePassword,
  deleteAccount,
  resetProgress,
  signOutEverywhereElse,
  updateSettings,
} from "@/lib/actions/profile";
import { DataExportButton } from "@/components/profile/data-export-button";
import { cn } from "@/lib/utils/cn";

export type SettingsValues = {
  theme: string;
  notificationsEnabled: boolean;
  remindRevision: boolean;
  remindTasks: boolean;
  remindHabits: boolean;
  remindExamCountdown: boolean;
  pomodoroFocusMinutes: number;
  pomodoroShortBreak: number;
  pomodoroLongBreak: number;
  pomodoroCycles: number;
  soundEnabled: boolean;
};

function Toggle({
  label,
  description,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start justify-between gap-3 rounded-xl border border-line p-3 transition-colors hover:bg-surface-2",
        disabled && "cursor-not-allowed opacity-60",
      )}
    >
      <span className="min-w-0">
        <span className="block text-sm font-medium">{label}</span>
        {description ? <span className="block text-xs text-fg-muted">{description}</span> : null}
      </span>
      <span className="relative mt-0.5 shrink-0">
        <input
          type="checkbox"
          className="peer sr-only"
          checked={checked}
          disabled={disabled}
          onChange={(event) => onChange(event.target.checked)}
        />
        <span className="block h-5 w-9 rounded-full bg-surface-3 transition-colors peer-checked:bg-brand" />
        <span className="absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white transition-transform peer-checked:translate-x-4" />
      </span>
    </label>
  );
}

export function SettingsPanel({ initial }: { initial: SettingsValues }) {
  const router = useRouter();
  const { toast } = useToast();
  const { theme, setTheme } = useTheme();
  const [values, setValues] = React.useState(initial);
  const [pending, setPending] = React.useState(false);

  const set = <K extends keyof SettingsValues>(key: K, value: SettingsValues[K]) =>
    setValues((prev) => ({ ...prev, [key]: value }));

  const dirty = JSON.stringify(values) !== JSON.stringify(initial);

  const save = async () => {
    setPending(true);
    const result = await updateSettings({
      theme: values.theme as "light" | "dark" | "system",
      notificationsEnabled: values.notificationsEnabled,
      remindRevision: values.remindRevision,
      remindTasks: values.remindTasks,
      remindHabits: values.remindHabits,
      remindExamCountdown: values.remindExamCountdown,
      pomodoroFocusMinutes: values.pomodoroFocusMinutes,
      pomodoroShortBreak: values.pomodoroShortBreak,
      pomodoroLongBreak: values.pomodoroLongBreak,
      pomodoroCycles: values.pomodoroCycles,
      soundEnabled: values.soundEnabled,
    });
    setPending(false);
    if (!result.ok) {
      toast({ title: result.error, tone: "error" });
      return;
    }
    toast({ title: "Settings saved", tone: "success" });
    router.refresh();
  };

  return (
    <div className="space-y-5">
      <Card className="p-5">
        <SectionHeading title="Appearance" description="Applies immediately and is remembered on this account." className="mb-3" />
        <div className="grid grid-cols-3 gap-2">
          {[
            { value: "light", label: "Light", icon: Sun },
            { value: "dark", label: "Dark", icon: Moon },
            { value: "system", label: "System", icon: Monitor },
          ].map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={theme === option.value}
              onClick={() => {
                setTheme(option.value as "light" | "dark" | "system");
                set("theme", option.value);
              }}
              className={cn(
                "flex flex-col items-center gap-1.5 rounded-xl border p-4 text-sm font-medium transition-colors",
                theme === option.value
                  ? "border-brand bg-brand-soft text-brand"
                  : "border-line bg-surface text-fg-muted hover:text-fg",
              )}
            >
              <option.icon className="h-4 w-4" aria-hidden />
              {option.label}
            </button>
          ))}
        </div>
      </Card>

      <Card className="p-5">
        <SectionHeading
          title="Reminders"
          description="In-app notifications, generated from your own due items."
          className="mb-3"
        />
        <div className="space-y-2">
          <Toggle
            label="Enable notifications"
            description="Turn everything below on or off at once."
            checked={values.notificationsEnabled}
            onChange={(value) => set("notificationsEnabled", value)}
          />
          <Toggle
            label="Revision due"
            description="When spaced-repetition items or flashcards come due."
            checked={values.remindRevision}
            disabled={!values.notificationsEnabled}
            onChange={(value) => set("remindRevision", value)}
          />
          <Toggle
            label="Tasks"
            description="Tasks due today and anything overdue."
            checked={values.remindTasks}
            disabled={!values.notificationsEnabled}
            onChange={(value) => set("remindTasks", value)}
          />
          <Toggle
            label="Habits"
            description="A nudge if a tracked habit has not been ticked."
            checked={values.remindHabits}
            disabled={!values.notificationsEnabled}
            onChange={(value) => set("remindHabits", value)}
          />
          <Toggle
            label="Exam countdown"
            description="Milestone reminders as the exam gets closer."
            checked={values.remindExamCountdown}
            disabled={!values.notificationsEnabled}
            onChange={(value) => set("remindExamCountdown", value)}
          />
        </div>
      </Card>

      <Card className="p-5">
        <SectionHeading title="Focus timer defaults" className="mb-3" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Field label="Focus (min)">
            <Input
              type="number"
              min={5}
              max={90}
              value={values.pomodoroFocusMinutes}
              onChange={(e) => set("pomodoroFocusMinutes", Math.max(5, Math.min(90, Number(e.target.value) || 25)))}
            />
          </Field>
          <Field label="Short break">
            <Input
              type="number"
              min={1}
              max={30}
              value={values.pomodoroShortBreak}
              onChange={(e) => set("pomodoroShortBreak", Math.max(1, Math.min(30, Number(e.target.value) || 5)))}
            />
          </Field>
          <Field label="Long break">
            <Input
              type="number"
              min={5}
              max={60}
              value={values.pomodoroLongBreak}
              onChange={(e) => set("pomodoroLongBreak", Math.max(5, Math.min(60, Number(e.target.value) || 15)))}
            />
          </Field>
          <Field label="Cycles">
            <Input
              type="number"
              min={2}
              max={8}
              value={values.pomodoroCycles}
              onChange={(e) => set("pomodoroCycles", Math.max(2, Math.min(8, Number(e.target.value) || 4)))}
            />
          </Field>
        </div>
        <div className="mt-3">
          <Toggle
            label="Sound on timer end"
            checked={values.soundEnabled}
            onChange={(value) => set("soundEnabled", value)}
          />
        </div>
      </Card>

      <div className="sticky bottom-20 z-10 flex justify-end lg:bottom-4">
        <Button onClick={() => void save()} loading={pending} disabled={!dirty} size="lg" className="shadow-[var(--shadow-card)]">
          <Save className="h-4 w-4" /> Save settings
        </Button>
      </div>

      <SecurityCard />
      <DataCard />
    </div>
  );
}

function SecurityCard() {
  const { toast } = useToast();
  const [open, setOpen] = React.useState(false);
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [pending, setPending] = React.useState(false);
  const [signingOut, setSigningOut] = React.useState(false);

  const submit = async () => {
    setPending(true);
    setErrors({});
    const result = await changePassword({ currentPassword, newPassword, confirmPassword });
    setPending(false);
    if (!result.ok) {
      setErrors(result.fieldErrors ?? {});
      toast({ title: result.error, tone: "error" });
      return;
    }
    toast({ title: result.message ?? "Password changed", tone: "success" });
    setOpen(false);
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
  };

  return (
    <Card className="p-5">
      <SectionHeading title="Security" className="mb-3" />
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => setOpen(true)}>
          <KeyRound className="h-4 w-4" /> Change password
        </Button>
        <Button
          variant="ghost"
          loading={signingOut}
          onClick={async () => {
            setSigningOut(true);
            const result = await signOutEverywhereElse();
            setSigningOut(false);
            toast({
              title: result.ok ? (result.message ?? "Done") : result.error,
              tone: result.ok ? "success" : "error",
            });
          }}
        >
          Sign out other devices
        </Button>
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Change password"
        description="Other devices are signed out when the password changes."
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void submit()} loading={pending} disabled={!currentPassword || newPassword.length < 8}>
              Update password
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Current password" error={errors.currentPassword}>
            <Input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
          </Field>
          <Field label="New password" hint="At least 8 characters" error={errors.newPassword}>
            <Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
          </Field>
          <Field label="Confirm new password" error={errors.confirmPassword}>
            <Input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
          </Field>
        </div>
      </Modal>
    </Card>
  );
}

function DataCard() {
  const router = useRouter();
  const { toast } = useToast();
  const [resetOpen, setResetOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [confirmText, setConfirmText] = React.useState("");
  const [pending, setPending] = React.useState(false);

  return (
    <Card className="border-danger/30 p-5">
      <SectionHeading title="Your data" description="You own everything here. Take it or delete it at any time." className="mb-3" />
      <div className="flex flex-wrap gap-2">
        <DataExportButton />
        <Button
          variant="outline"
          onClick={() => {
            setConfirmText("");
            setResetOpen(true);
          }}
        >
          Reset practice history
        </Button>
        <Button
          variant="ghost"
          className="text-danger"
          onClick={() => {
            setConfirmText("");
            setDeleteOpen(true);
          }}
        >
          <Trash2 className="h-4 w-4" /> Delete account
        </Button>
      </div>

      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset practice history?"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setResetOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={pending}
              disabled={confirmText !== "RESET"}
              onClick={async () => {
                setPending(true);
                const result = await resetProgress(confirmText);
                setPending(false);
                if (!result.ok) {
                  toast({ title: result.error, tone: "error" });
                  return;
                }
                setResetOpen(false);
                toast({ title: "Practice history cleared", tone: "success" });
                router.refresh();
              }}
            >
              Reset history
            </Button>
          </>
        }
      >
        <p className="flex items-start gap-2 text-sm text-fg-muted">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
          This deletes every attempt, session, mistake and study log. Notes, flashcards, tasks and your timetable are
          kept. Analytics will start again from zero.
        </p>
        <Field label="Type RESET to confirm" className="mt-3">
          <Input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder="RESET" />
        </Field>
      </Modal>

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete your account?"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={pending}
              disabled={confirmText !== "DELETE"}
              onClick={async () => {
                setPending(true);
                const result = await deleteAccount(confirmText);
                setPending(false);
                if (!result.ok) {
                  toast({ title: result.error, tone: "error" });
                  return;
                }
                window.location.href = "/";
              }}
            >
              {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Delete permanently
            </Button>
          </>
        }
      >
        <p className="flex items-start gap-2 text-sm text-fg-muted">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden />
          Everything is removed permanently — attempts, notes, flashcards, plans and settings. Export your data first if
          you want to keep it.
        </p>
        <Field label="Type DELETE to confirm" className="mt-3">
          <Input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder="DELETE" />
        </Field>
      </Modal>
    </Card>
  );
}
