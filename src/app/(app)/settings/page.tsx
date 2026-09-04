import type { Metadata } from "next";
import { requireOnboardedUser } from "@/lib/auth/session";
import { getProfilePage } from "@/lib/queries/profile";
import { getAiQuota } from "@/lib/plan";
import { isAiConfigured } from "@/lib/ai/client";
import { PlanCard } from "@/components/profile/plan-card";
import { PageHeader } from "@/components/layout/page-header";
import { SettingsPanel } from "@/components/profile/settings-panel";

export const metadata: Metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await requireOnboardedUser();
  const [{ settings }, quota] = await Promise.all([getProfilePage(user.id), getAiQuota(user.id)]);

  return (
    <>
      <PageHeader
        title="Settings"
        description="Appearance, reminders, timer defaults, security and your data."
        backHref="/profile"
        backLabel="Profile"
      />
      <div className="max-w-3xl space-y-5">
        <PlanCard plan={quota.plan} quota={quota} aiEnabled={isAiConfigured()} />
        <SettingsPanel
          initial={{
            theme: settings?.theme ?? "system",
            notificationsEnabled: settings?.notificationsEnabled ?? true,
            remindRevision: settings?.remindRevision ?? true,
            remindTasks: settings?.remindTasks ?? true,
            remindHabits: settings?.remindHabits ?? false,
            remindExamCountdown: settings?.remindExamCountdown ?? true,
            pomodoroFocusMinutes: settings?.pomodoroFocusMinutes ?? 25,
            pomodoroShortBreak: settings?.pomodoroShortBreak ?? 5,
            pomodoroLongBreak: settings?.pomodoroLongBreak ?? 15,
            pomodoroCycles: settings?.pomodoroCycles ?? 4,
            soundEnabled: settings?.soundEnabled ?? true,
          }}
        />
      </div>
    </>
  );
}
