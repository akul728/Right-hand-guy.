import Link from "next/link";
import type { Metadata } from "next";
import { Award, Clock, Flame, LogOut, Settings, Target } from "lucide-react";
import { requireOnboardedUser } from "@/lib/auth/session";
import { getProfilePage, getAchievementProgress, getUnlockedAchievements } from "@/lib/queries/profile";
import { syncAchievements } from "@/lib/actions/profile";
import { ACHIEVEMENTS } from "@/lib/achievements";
import { signOutAction } from "@/lib/actions/auth";
import { PageHeader } from "@/components/layout/page-header";
import { Card, SectionHeading } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { ProfileForm } from "@/components/profile/profile-form";
import { DataExportButton } from "@/components/profile/data-export-button";
import { formatDate, formatDateTime } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

export const metadata: Metadata = { title: "Profile" };
export const dynamic = "force-dynamic";

const COLOR_CLASS: Record<string, string> = {
  indigo: "bg-indigo-500",
  emerald: "bg-emerald-500",
  amber: "bg-amber-500",
  rose: "bg-rose-500",
  sky: "bg-sky-500",
  violet: "bg-violet-500",
};

export default async function ProfilePage() {
  const user = await requireOnboardedUser();

  // Unlock anything newly earned before rendering, so the count is honest.
  await syncAchievements();

  const [data, progress, unlocked] = await Promise.all([
    getProfilePage(user.id),
    getAchievementProgress(user.id),
    getUnlockedAchievements(user.id),
  ]);

  const { profile, account, stats } = data;
  const initials = (profile?.name ?? account?.email ?? "?")
    .split(" ")
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const recentUnlocks = ACHIEVEMENTS.filter((item) => unlocked.has(item.key)).slice(0, 4);

  return (
    <>
      <PageHeader
        title="Profile"
        description="Your account, targets and everything the app has recorded about your preparation."
        actions={
          <>
            <DataExportButton />
            <Link href="/settings" className={buttonStyles({ variant: "outline" })}>
              <Settings className="h-4 w-4" /> Settings
            </Link>
          </>
        }
      />

      <Card className="mb-5 flex flex-wrap items-center gap-4 p-5">
        <span
          className={cn(
            "flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-xl font-semibold text-white",
            COLOR_CLASS[profile?.avatarColor ?? "indigo"] ?? COLOR_CLASS.indigo,
          )}
        >
          {initials}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-lg font-semibold">{profile?.name ?? "Student"}</p>
          <p className="text-sm text-fg-muted">{account?.email}</p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <Badge tone="brand">
              {profile?.classLevel === "dropper" ? "Dropper" : `Class ${profile?.classLevel ?? "12"}`}
            </Badge>
            <Badge tone="neutral">
              {profile?.targetExam === "both"
                ? "JEE Main + Advanced"
                : profile?.targetExam === "advanced"
                  ? "JEE Advanced"
                  : "JEE Main"}
            </Badge>
            <Badge tone={account?.plan === "free" ? "outline" : "success"} className="uppercase">
              {account?.plan ?? "free"}
            </Badge>
            {account?.role === "admin" ? <Badge tone="warning">Admin</Badge> : null}
            {profile?.examDate ? (
              <span className="text-xs text-fg-subtle">Exam on {formatDate(profile.examDate, true)}</span>
            ) : null}
          </div>
        </div>
        <div className="flex items-center gap-4 text-center">
          <div>
            <p className="flex items-center justify-center gap-1 text-2xl font-semibold tabular-nums">
              <Flame className="h-4 w-4 text-amber-500" aria-hidden />
              {stats.streak}
            </p>
            <p className="text-xs text-fg-subtle">day streak</p>
          </div>
          <div>
            <p className="text-2xl font-semibold tabular-nums">{unlocked.size}</p>
            <p className="text-xs text-fg-subtle">of {ACHIEVEMENTS.length} badges</p>
          </div>
        </div>
      </Card>

      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          <ProfileForm
            initial={{
              name: profile?.name ?? "",
              classLevel: profile?.classLevel ?? "12",
              targetExam: profile?.targetExam ?? "both",
              examDate: profile?.examDate ?? null,
              prepLevel: profile?.prepLevel ?? "beginner",
              dailyStudyMinutes: profile?.dailyStudyMinutes ?? 180,
              targetScore: profile?.targetScore ?? null,
              targetRank: profile?.targetRank ?? null,
              avatarColor: profile?.avatarColor ?? "indigo",
            }}
          />

          <Card className="p-5">
            <SectionHeading
              title="Your record"
              description="Every number here comes from attempts you actually made."
              className="mb-3"
            />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: "Questions", value: stats.questions },
                { label: "Accuracy", value: `${stats.accuracy}%` },
                { label: "Study time", value: `${Math.floor(stats.studyMinutes / 60)}h` },
                { label: "Sessions", value: stats.sessions },
                { label: "Mock tests", value: stats.mocks },
                { label: "Mistakes fixed", value: stats.revisedMistakes },
                { label: "Notes", value: stats.notes },
                { label: "Flashcards", value: stats.flashcards },
              ].map((stat) => (
                <div key={stat.label} className="rounded-xl border border-line p-3">
                  <p className="text-lg font-semibold tabular-nums">{stat.value}</p>
                  <p className="text-xs text-fg-subtle">{stat.label}</p>
                </div>
              ))}
            </div>
            {stats.questions === 0 ? (
              <p className="mt-3 text-xs text-fg-muted">
                Nothing recorded yet — these fill in as soon as you start practising.
              </p>
            ) : null}
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <SectionHeading title="Badges" className="mb-0" />
              <Link href="/profile/achievements" className="text-sm font-medium text-brand hover:underline">
                See all
              </Link>
            </div>
            {recentUnlocks.length === 0 ? (
              <p className="mt-3 text-sm text-fg-muted">
                No badges yet. The first one unlocks the moment you answer a question.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {recentUnlocks.map((item) => (
                  <li key={item.key} className="flex items-center gap-3 rounded-xl border border-line p-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-soft text-brand">
                      <Award className="h-4 w-4" aria-hidden />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{item.title}</span>
                      <span className="text-xs text-fg-subtle">{item.description}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-5">
            <SectionHeading title="Account" className="mb-3" />
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-fg-muted">Member since</dt>
                <dd className="font-medium">{account?.createdAt ? formatDate(account.createdAt, true) : "—"}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-fg-muted">Last sign-in</dt>
                <dd className="font-medium">{account?.lastLoginAt ? formatDateTime(account.lastLoginAt) : "—"}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-fg-muted">Active sessions</dt>
                <dd className="font-medium tabular-nums">{data.activeSessions.length}</dd>
              </div>
            </dl>
            <div className="mt-4 space-y-2">
              <Link
                href="/settings"
                className={buttonStyles({ variant: "outline", size: "sm", className: "w-full" })}
              >
                <Settings className="h-4 w-4" /> Settings & security
              </Link>
              <form action={signOutAction}>
                <button type="submit" className={buttonStyles({ variant: "ghost", size: "sm", className: "w-full" })}>
                  <LogOut className="h-4 w-4" /> Sign out
                </button>
              </form>
            </div>
          </Card>

          <Card className="p-5">
            <SectionHeading title="Next badge" className="mb-3" />
            {(() => {
              const next = ACHIEVEMENTS.filter((item) => !unlocked.has(item.key)).sort(
                (a, b) => (progress[b.key] ?? 0) / b.target - (progress[a.key] ?? 0) / a.target,
              )[0];
              if (!next) return <p className="text-sm text-fg-muted">Every badge unlocked. Genuinely impressive.</p>;
              const current = Math.min(progress[next.key] ?? 0, next.target);
              return (
                <>
                  <p className="text-sm font-medium">{next.title}</p>
                  <p className="text-xs text-fg-muted">{next.description}</p>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-3">
                    <div className="h-full rounded-full bg-brand" style={{ width: `${(current / next.target) * 100}%` }} />
                  </div>
                  <p className="mt-1 text-xs tabular-nums text-fg-subtle">
                    {current} / {next.target}
                  </p>
                </>
              );
            })()}
          </Card>

          <Card className="p-5">
            <SectionHeading title="Quick links" className="mb-3" />
            <div className="space-y-1.5">
              {[
                { href: "/analytics", label: "Your analytics", icon: Target },
                { href: "/analytics/study", label: "Where your time goes", icon: Clock },
                { href: "/profile/achievements", label: "All badges", icon: Award },
              ].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex items-center gap-2 rounded-xl border border-line p-3 text-sm transition-colors hover:bg-surface-2"
                >
                  <item.icon className="h-4 w-4 text-fg-subtle" aria-hidden /> {item.label}
                </Link>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
