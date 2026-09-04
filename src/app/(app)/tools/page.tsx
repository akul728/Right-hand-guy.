import Link from "next/link";
import type { Metadata } from "next";
import { requireOnboardedUser } from "@/lib/auth/session";
import { toolCards } from "@/lib/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils/cn";

export const metadata: Metadata = { title: "Tools" };
export const dynamic = "force-dynamic";

const GROUPS: { key: "practice" | "learn" | "plan" | "utility"; title: string; description: string }[] = [
  { key: "practice", title: "Practice", description: "Everything that puts questions in front of you." },
  { key: "learn", title: "Learn", description: "Understanding, recall and revision." },
  { key: "plan", title: "Plan", description: "Time, tasks and everything with a deadline." },
  { key: "utility", title: "Utilities", description: "Small tools that save time." },
];

export default async function ToolsPage() {
  await requireOnboardedUser();

  return (
    <>
      <PageHeader
        title="Tools"
        description="Every feature in the app, in one place. Nothing here is a placeholder — each card opens something that works."
      />

      <div className="space-y-8">
        {GROUPS.map((group) => {
          const cards = toolCards.filter((card) => card.group === group.key);
          if (cards.length === 0) return null;
          return (
            <section key={group.key}>
              <h2 className="text-sm font-semibold">{group.title}</h2>
              <p className="mb-3 text-xs text-fg-muted">{group.description}</p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {cards.map((card) => (
                  <Link key={card.href} href={card.href} className="group">
                    <Card className="h-full p-4 transition-all hover:-translate-y-0.5 hover:border-line-strong hover:shadow-[var(--shadow-card)]">
                      <span
                        className={cn(
                          "flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br",
                          card.accent,
                        )}
                      >
                        <card.icon className="h-4 w-4" aria-hidden />
                      </span>
                      <p className="mt-3 text-sm font-semibold text-fg group-hover:text-brand">{card.title}</p>
                      <p className="mt-1 text-xs leading-relaxed text-fg-muted">{card.description}</p>
                    </Card>
                  </Link>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
