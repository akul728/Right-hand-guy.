import Link from "next/link";
import type { Metadata } from "next";
import {
  ArrowRight,
  Brain,
  FlaskConical,
  Network,
  NotebookPen,
  Repeat,
  Shapes,
  Sparkles,
} from "lucide-react";
import { requireOnboardedUser } from "@/lib/auth/session";
import { getLearnOverview } from "@/lib/queries/learn";
import { PageHeader } from "@/components/layout/page-header";
import { Card, SectionHeading } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import { cn } from "@/lib/utils/cn";
import { relativeTime } from "@/lib/utils/format";

export const metadata: Metadata = { title: "Learn" };
export const dynamic = "force-dynamic";

export default async function LearnPage() {
  const user = await requireOnboardedUser();
  const overview = await getLearnOverview(user.id);

  const tiles = [
    {
      href: "/learn/concepts",
      icon: Brain,
      title: "Concept explainer",
      description: "Chapter-by-chapter breakdown with formulas, topics and your own accuracy.",
      meta: null,
    },
    {
      href: "/learn/revision",
      icon: Repeat,
      title: "Revision centre",
      description: "Spaced repetition queue for chapters, concepts and mistakes.",
      meta: overview.dueRevision > 0 ? `${overview.dueRevision} due` : "Nothing due",
      urgent: overview.dueRevision > 0,
    },
    {
      href: "/learn/flashcards",
      icon: Shapes,
      title: "Flashcards",
      description: "Active recall with an SM-2 style scheduler.",
      meta: overview.dueCards > 0 ? `${overview.dueCards} due` : `${overview.totalCards} cards`,
      urgent: overview.dueCards > 0,
    },
    {
      href: "/learn/notes",
      icon: NotebookPen,
      title: "Notes",
      description: "Your own notes, searchable and linked to chapters.",
      meta: `${overview.noteCount} notes`,
    },
    {
      href: "/learn/formulas",
      icon: FlaskConical,
      title: "Formula sheets",
      description: "Every formula in the bank, grouped by subject and chapter.",
      meta: `${overview.formulaCount} formulas`,
    },
    {
      href: "/learn/mind-maps",
      icon: Network,
      title: "Mind maps",
      description: "Build a visual tree of how a chapter fits together.",
      meta: `${overview.mapCount} maps`,
    },
    {
      href: "/learn/tutor",
      icon: Sparkles,
      title: "Study assistant",
      description: "Ask for an explanation, a plan or a summary.",
      meta: null,
    },
  ];

  return (
    <>
      <PageHeader
        title="Learn"
        description="Understand it, write it down, then make sure it stays learned."
        actions={
          overview.dueRevision + overview.dueCards > 0 ? (
            <Link href="/learn/revision" className={buttonStyles({ variant: "primary" })}>
              <Repeat className="h-4 w-4" /> Start revision
            </Link>
          ) : null
        }
      />

      {overview.dueRevision + overview.dueCards + overview.dueMistakes > 0 ? (
        <Card className="mb-5 border-brand/40 bg-brand-soft p-4">
          <p className="text-sm font-semibold">Due right now</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {overview.dueRevision > 0 ? (
              <Link href="/learn/revision" className={buttonStyles({ variant: "outline", size: "sm" })}>
                {overview.dueRevision} revision {overview.dueRevision === 1 ? "item" : "items"}
              </Link>
            ) : null}
            {overview.dueCards > 0 ? (
              <Link href="/learn/flashcards?mode=review" className={buttonStyles({ variant: "outline", size: "sm" })}>
                {overview.dueCards} flashcards
              </Link>
            ) : null}
            {overview.dueMistakes > 0 ? (
              <Link href="/practice/new?mode=mistake&count=10" className={buttonStyles({ variant: "outline", size: "sm" })}>
                {overview.dueMistakes} mistakes to re-attempt
              </Link>
            ) : null}
          </div>
        </Card>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {tiles.map((tile) => (
          <Link
            key={tile.href}
            href={tile.href}
            className="group rounded-2xl border border-line bg-surface p-4 transition-all hover:-translate-y-0.5 hover:border-line-strong hover:shadow-[var(--shadow-card)]"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-soft text-brand">
                <tile.icon className="h-4 w-4" aria-hidden />
              </span>
              {tile.meta ? (
                <Badge tone={tile.urgent ? "warning" : "neutral"}>{tile.meta}</Badge>
              ) : null}
            </div>
            <p className={cn("mt-3 text-sm font-semibold text-fg group-hover:text-brand")}>{tile.title}</p>
            <p className="mt-1 text-xs leading-relaxed text-fg-muted">{tile.description}</p>
          </Link>
        ))}
      </div>

      <Card className="mt-6">
        <div className="flex items-center justify-between p-5 pb-3">
          <SectionHeading title="Recent notes" className="mb-0" />
          <Link href="/learn/notes" className="text-sm font-medium text-brand hover:underline">
            All notes
          </Link>
        </div>
        {overview.recentNotes.length === 0 ? (
          <div className="p-5 pt-0">
            <EmptyState
              compact
              icon={NotebookPen}
              title="No notes yet"
              description="Write down the thing you keep forgetting — it takes thirty seconds and saves you marks."
              actionLabel="Write a note"
              actionHref="/learn/notes?new=1"
            />
          </div>
        ) : (
          <ul className="border-t border-line">
            {overview.recentNotes.map((note) => (
              <li key={note.id}>
                <Link
                  href={`/learn/notes?note=${note.id}`}
                  className="flex items-center justify-between gap-3 border-b border-line px-5 py-3 transition-colors last:border-0 hover:bg-surface-2"
                >
                  <span className="truncate text-sm font-medium">{note.title}</span>
                  <span className="flex shrink-0 items-center gap-2 text-xs text-fg-muted">
                    {note.isPinned ? <Badge tone="brand">Pinned</Badge> : null}
                    {relativeTime(note.updatedAt)}
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
