import Link from "next/link";
import type { Metadata } from "next";
import { ChevronRight, LogOut, Settings, Shield, User } from "lucide-react";
import { requireOnboardedUser } from "@/lib/auth/session";
import { learnNav, plannerNav, practiceNav, analyticsNav, toolCards } from "@/lib/navigation";
import { signOutAction } from "@/lib/actions/auth";
import { getLearnOverview } from "@/lib/queries/learn";
import { getTaskCounts } from "@/lib/queries/planner";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";

export const metadata: Metadata = { title: "More" };
export const dynamic = "force-dynamic";

export default async function MorePage() {
  const user = await requireOnboardedUser();
  const [learn, tasks] = await Promise.all([getLearnOverview(user.id), getTaskCounts(user.id)]);

  const sections = [
    { title: "Practice", items: practiceNav },
    { title: "Learn", items: learnNav },
    { title: "Planner", items: plannerNav },
    { title: "Analytics", items: analyticsNav },
  ];

  const badgeFor = (href: string) => {
    if (href === "/learn/revision" && learn.dueRevision > 0) return `${learn.dueRevision} due`;
    if (href === "/learn/flashcards" && learn.dueCards > 0) return `${learn.dueCards} due`;
    if (href === "/practice/mistakes" && learn.dueMistakes > 0) return `${learn.dueMistakes} due`;
    if (href === "/planner/tasks" && tasks.open > 0) return `${tasks.open} open`;
    return null;
  };

  return (
    <>
      <PageHeader title="More" description="Everything in the app, grouped the way the navigation is." />

      <div className="mb-5 grid grid-cols-2 gap-3">
        <Link href="/profile" className="rounded-2xl border border-line bg-surface p-4 transition-colors hover:bg-surface-2">
          <User className="h-5 w-5 text-brand" aria-hidden />
          <p className="mt-2 text-sm font-semibold">Profile</p>
          <p className="text-xs text-fg-muted">Targets, record and badges</p>
        </Link>
        <Link href="/settings" className="rounded-2xl border border-line bg-surface p-4 transition-colors hover:bg-surface-2">
          <Settings className="h-5 w-5 text-brand" aria-hidden />
          <p className="mt-2 text-sm font-semibold">Settings</p>
          <p className="text-xs text-fg-muted">Theme, reminders, your data</p>
        </Link>
      </div>

      <div className="space-y-5">
        {sections.map((section) => (
          <Card key={section.title} className="overflow-hidden">
            <p className="border-b border-line px-4 py-3 text-sm font-semibold">{section.title}</p>
            <ul>
              {section.items.map((item) => {
                const badge = badgeFor(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="flex items-center gap-3 border-b border-line px-4 py-3 transition-colors last:border-0 hover:bg-surface-2"
                    >
                      {item.icon ? <item.icon className="h-4 w-4 shrink-0 text-fg-subtle" aria-hidden /> : null}
                      <span className="min-w-0 flex-1 truncate text-sm">{item.label}</span>
                      {badge ? <Badge tone="warning">{badge}</Badge> : null}
                      <ChevronRight className="h-4 w-4 shrink-0 text-fg-subtle" aria-hidden />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Card>
        ))}

        <Card className="overflow-hidden">
          <p className="border-b border-line px-4 py-3 text-sm font-semibold">Utilities</p>
          <ul>
            {toolCards
              .filter((card) => card.group === "utility")
              .map((card) => (
                <li key={card.href}>
                  <Link
                    href={card.href}
                    className="flex items-center gap-3 border-b border-line px-4 py-3 transition-colors last:border-0 hover:bg-surface-2"
                  >
                    <card.icon className="h-4 w-4 shrink-0 text-fg-subtle" aria-hidden />
                    <span className="min-w-0 flex-1 truncate text-sm">{card.title}</span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-fg-subtle" aria-hidden />
                  </Link>
                </li>
              ))}
          </ul>
        </Card>

        {user.role === "admin" ? (
          <Card className="overflow-hidden">
            <p className="border-b border-line px-4 py-3 text-sm font-semibold">Administration</p>
            <Link
              href="/admin"
              className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-2"
            >
              <Shield className="h-4 w-4 shrink-0 text-fg-subtle" aria-hidden />
              <span className="min-w-0 flex-1 truncate text-sm">Question bank & imports</span>
              <ChevronRight className="h-4 w-4 shrink-0 text-fg-subtle" aria-hidden />
            </Link>
          </Card>
        ) : null}

        <form action={signOutAction}>
          <button type="submit" className={buttonStyles({ variant: "outline", className: "w-full" })}>
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </form>
      </div>
    </>
  );
}
