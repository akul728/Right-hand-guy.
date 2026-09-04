import type { Metadata } from "next";
import { Award, Bug, Clipboard, Clock, Flame, Layers, NotebookPen, Repeat, Target } from "lucide-react";
import { requireOnboardedUser } from "@/lib/auth/session";
import { getAchievementProgress, getUnlockedAchievements } from "@/lib/queries/profile";
import { syncAchievements } from "@/lib/actions/profile";
import { ACHIEVEMENTS } from "@/lib/achievements";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils/cn";
import { relativeTime } from "@/lib/utils/format";

export const metadata: Metadata = { title: "Badges" };
export const dynamic = "force-dynamic";

const ICONS: Record<string, React.ElementType> = {
  target: Target,
  layers: Layers,
  flame: Flame,
  clipboard: Clipboard,
  bug: Bug,
  repeat: Repeat,
  notebook: NotebookPen,
  clock: Clock,
};

export default async function AchievementsPage() {
  const user = await requireOnboardedUser();
  await syncAchievements();

  const [progress, unlocked] = await Promise.all([
    getAchievementProgress(user.id),
    getUnlockedAchievements(user.id),
  ]);

  const earned = ACHIEVEMENTS.filter((item) => unlocked.has(item.key));
  const pending = ACHIEVEMENTS.filter((item) => !unlocked.has(item.key));

  return (
    <>
      <PageHeader
        eyebrow="Profile"
        title="Badges"
        description="Earned from work you actually did — questions solved, mistakes fixed, revisions completed."
        backHref="/profile"
        backLabel="Profile"
        actions={
          <Badge tone="brand">
            {earned.length} of {ACHIEVEMENTS.length} unlocked
          </Badge>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[...earned, ...pending].map((item) => {
          const Icon = ICONS[item.icon] ?? Award;
          const isEarned = unlocked.has(item.key);
          const current = Math.min(progress[item.key] ?? 0, item.target);
          const pct = Math.round((current / item.target) * 100);

          return (
            <Card key={item.key} className={cn("p-4", !isEarned && "opacity-90")}>
              <div className="flex items-start gap-3">
                <span
                  className={cn(
                    "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                    isEarned ? "bg-brand text-white" : "bg-surface-3 text-fg-subtle",
                  )}
                >
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{item.title}</p>
                  <p className="text-xs text-fg-muted">{item.description}</p>
                </div>
                {isEarned ? <Badge tone="success">Unlocked</Badge> : null}
              </div>

              {isEarned ? (
                <p className="mt-3 text-xs text-fg-subtle">Earned {relativeTime(unlocked.get(item.key) as Date)}</p>
              ) : (
                <>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-3">
                    <div className="h-full rounded-full bg-brand/70" style={{ width: `${pct}%` }} />
                  </div>
                  <p className="mt-1 text-xs tabular-nums text-fg-subtle">
                    {current} / {item.target}
                  </p>
                </>
              )}
            </Card>
          );
        })}
      </div>

      <Card className="mt-5 p-4">
        <p className="text-xs leading-relaxed text-fg-muted">
          There is deliberately no badge for studying late, skipping sleep or logging extreme hours. Everything here
          rewards consistency and finished work, because that is what actually correlates with a better rank.
        </p>
      </Card>
    </>
  );
}
