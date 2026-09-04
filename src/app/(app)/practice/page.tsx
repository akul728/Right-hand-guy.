import Link from "next/link";
import type { Metadata } from "next";
import {
  ArrowRight,
  BookMarked,
  Bug,
  ClipboardList,
  Layers,
  ListChecks,
  Play,
  Sparkles,
  Star,
  Timer,
} from "lucide-react";
import { requireOnboardedUser } from "@/lib/auth/session";
import { getPracticeHome } from "@/lib/queries/practice";
import { getTodayStats, getWeakAreas } from "@/lib/analytics/stats";
import { PageHeader } from "@/components/layout/page-header";
import { Card, SectionHeading } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import { ProgressBar } from "@/components/ui/progress";
import { DAILY_QUESTION_TARGET } from "@/lib/config";
import { cn } from "@/lib/utils/cn";
import { formatSeconds, relativeTime } from "@/lib/utils/format";

export const metadata: Metadata = { title: "Practice" };
export const dynamic = "force-dynamic";

const modes = [
  {
    href: "/practice/new?mode=practice",
    icon: Play,
    title: "Practice session",
    description: "Pick a chapter and get instant feedback after every question.",
    accent: "text-brand",
  },
  {
    href: "/practice/new?mode=timed&minutes=15",
    icon: Timer,
    title: "Timed drill",
    description: "Beat the clock — build speed under mild pressure.",
    accent: "text-amber-600 dark:text-amber-400",
  },
  {
    href: "/practice/new?mode=test&minutes=30&count=20",
    icon: ClipboardList,
    title: "Test mode",
    description: "Exam-like. No feedback until you submit the paper.",
    accent: "text-violet-600 dark:text-violet-400",
  },
  {
    href: "/practice/quiz",
    icon: Sparkles,
    title: "Quick quiz",
    description: "Five questions, right now. Great for a five-minute gap.",
    accent: "text-emerald-600 dark:text-emerald-400",
  },
];

export default async function PracticePage() {
  const user = await requireOnboardedUser();
  const [home, today, weak] = await Promise.all([
    getPracticeHome(user.id),
    getTodayStats(user.id),
    getWeakAreas(user.id, 3),
  ]);

  return (
    <>
      <PageHeader
        title="Practice"
        description="Solve, get feedback, and turn every mistake into something you have actually fixed."
        actions={
          <>
            <Link href="/practice/questions" className={buttonStyles({ variant: "outline" })}>
              <Layers className="h-4 w-4" /> Question bank
            </Link>
            <Link href="/practice/new" className={buttonStyles({ variant: "primary" })}>
              <Play className="h-4 w-4" /> New session
            </Link>
          </>
        }
      />

      {home.inProgress ? (
        <Card className="mb-5 flex flex-wrap items-center justify-between gap-3 border-brand/40 bg-brand-soft p-4">
          <div>
            <p className="text-sm font-semibold text-fg">Session in progress — {home.inProgress.title}</p>
            <p className="text-xs text-fg-muted">
              {home.inProgress.questionCount} questions · started {relativeTime(home.inProgress.startedAt)}
            </p>
          </div>
          <Link href={`/practice/session/${home.inProgress.id}`} className={buttonStyles({ variant: "primary", size: "sm" })}>
            Resume <ArrowRight className="h-4 w-4" />
          </Link>
        </Card>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {modes.map((mode) => (
          <Link
            key={mode.href}
            href={mode.href}
            className="group rounded-2xl border border-line bg-surface p-4 transition-all hover:-translate-y-0.5 hover:border-line-strong hover:shadow-[var(--shadow-card)]"
          >
            <mode.icon className={cn("h-5 w-5", mode.accent)} aria-hidden />
            <p className="mt-3 text-sm font-semibold text-fg group-hover:text-brand">{mode.title}</p>
            <p className="mt-1 text-xs leading-relaxed text-fg-muted">{mode.description}</p>
          </Link>
        ))}
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          <Card className="p-5">
            <SectionHeading title="Today" description="Everything below is computed from your own attempts." />
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat label="Questions" value={today.questionsSolved} />
              <Stat label="Accuracy" value={today.questionsSolved > 0 ? `${Math.round(today.accuracy)}%` : "—"} />
              <Stat label="Study time" value={today.studyMinutes > 0 ? `${today.studyMinutes}m` : "—"} />
              <Stat label="Day streak" value={today.streak} />
            </div>
            <div className="mt-4">
              <div className="mb-1.5 flex items-center justify-between text-xs text-fg-muted">
                <span>Daily target</span>
                <span>
                  {today.questionsSolved} / {DAILY_QUESTION_TARGET} questions
                </span>
              </div>
              <ProgressBar value={today.questionsSolved} max={DAILY_QUESTION_TARGET} />
            </div>
          </Card>

          <Card>
            <div className="flex items-center justify-between p-5 pb-3">
              <SectionHeading title="Recent sessions" className="mb-0" />
              <Link href="/practice/sessions" className="text-sm font-medium text-brand hover:underline">
                View all
              </Link>
            </div>
            {home.recent.length === 0 ? (
              <div className="p-5 pt-0">
                <EmptyState
                  compact
                  icon={ListChecks}
                  title="No sessions yet"
                  description="Start a practice session and your history will build up here."
                  actionLabel="Start practising"
                  actionHref="/practice/new"
                />
              </div>
            ) : (
              <ul className="border-t border-line">
                {home.recent.map((session) => (
                  <li key={session.id}>
                    <Link
                      href={`/practice/session/${session.id}/results`}
                      className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5 transition-colors last:border-0 hover:bg-surface-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-fg">{session.title}</p>
                        <p className="mt-0.5 text-xs text-fg-muted">
                          {session.correct}/{session.questionCount} correct ·{" "}
                          {formatSeconds(session.durationSeconds)} · {relativeTime(session.completedAt!)}
                        </p>
                      </div>
                      <Badge
                        tone={
                          Number(session.accuracy) >= 75 ? "success" : Number(session.accuracy) >= 50 ? "warning" : "danger"
                        }
                      >
                        {Math.round(Number(session.accuracy))}%
                      </Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="p-5">
            <SectionHeading title="Your library" className="mb-3" />
            <div className="space-y-2">
              <LibraryLink
                href="/practice/mistakes"
                icon={Bug}
                label="Mistake book"
                value={home.mistakeCount}
                hint={home.dueMistakeCount > 0 ? `${home.dueMistakeCount} due for review` : "All caught up"}
                tone={home.dueMistakeCount > 0 ? "warning" : "neutral"}
              />
              <LibraryLink
                href="/practice/bookmarks"
                icon={Star}
                label="Saved questions"
                value={home.bookmarkCount}
                hint="Bookmarked for later"
              />
              <LibraryLink
                href="/practice/questions"
                icon={BookMarked}
                label="Question bank"
                value={home.bank.total}
                hint={`${home.bank.imported} imported · ${home.bank.demo} demo`}
              />
            </div>
            {home.mistakeCount > 0 ? (
              <Link
                href="/practice/new?mode=mistake&count=10"
                className={cn(buttonStyles({ variant: "soft", size: "sm" }), "mt-3 w-full")}
              >
                <Bug className="h-4 w-4" /> Practise 10 mistakes
              </Link>
            ) : null}
          </Card>

          <Card className="p-5">
            <SectionHeading title="Target your weak spots" className="mb-3" />
            {weak.length === 0 ? (
              <p className="text-sm text-fg-muted">
                Not enough attempts yet to call anything weak. Solve a few more questions and this will fill in with
                real, data-backed suggestions.
              </p>
            ) : (
              <ul className="space-y-2">
                {weak.map((area) => (
                  <li key={area.chapterId}>
                    <Link
                      href={`/practice/new?chapter=${area.chapterId}&count=10`}
                      className="flex items-center justify-between gap-3 rounded-xl border border-line p-3 transition-colors hover:border-line-strong hover:bg-surface-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{area.chapterName}</p>
                        <p className="text-xs text-fg-muted">
                          {area.subjectName} · {area.attempts} attempts
                        </p>
                      </div>
                      <Badge tone="danger">{Math.round(area.accuracy)}%</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {home.bank.demo > 0 ? (
            <Card className="p-4">
              <p className="text-xs leading-relaxed text-fg-muted">
                <strong className="text-fg">About this question bank.</strong> {home.bank.demo} questions are clearly
                marked <Badge tone="warning">DEMO</Badge> — they are written for the app, not copied from any paper.
                Import your own licensed dataset from{" "}
                <Link href="/admin/questions" className="font-medium text-brand hover:underline">
                  Admin → Questions
                </Link>{" "}
                to practise on real papers.
              </p>
            </Card>
          ) : null}
        </div>
      </div>
    </>
  );
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-surface-2 p-3">
      <p className="text-xs text-fg-muted">{label}</p>
      <p className="mt-0.5 text-xl font-semibold tabular-nums text-fg">{value}</p>
    </div>
  );
}

function LibraryLink({
  href,
  icon: Icon,
  label,
  value,
  hint,
  tone = "neutral",
}: {
  href: string;
  icon: React.ElementType;
  label: string;
  value: number;
  hint: string;
  tone?: "neutral" | "warning";
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3 rounded-xl border border-line p-3 transition-colors hover:border-line-strong hover:bg-surface-2"
    >
      <span className={cn("flex h-9 w-9 items-center justify-center rounded-lg", tone === "warning" ? "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300" : "bg-surface-3 text-fg-muted")}>
        <Icon className="h-4 w-4" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{label}</p>
        <p className="text-xs text-fg-muted">{hint}</p>
      </div>
      <span className="text-sm font-semibold tabular-nums">{value.toLocaleString()}</span>
    </Link>
  );
}
