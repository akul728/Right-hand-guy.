import Link from "next/link";
import type { Metadata } from "next";
import { Bug, Shapes } from "lucide-react";
import { requireOnboardedUser } from "@/lib/auth/session";
import { getRevisionQueue, getLearnOverview } from "@/lib/queries/learn";
import { getTaxonomy } from "@/lib/questions/service";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { buttonStyles } from "@/components/ui/button";
import { RevisionCentre } from "@/components/learn/revision-centre";

export const metadata: Metadata = { title: "Revision centre" };
export const dynamic = "force-dynamic";

export default async function RevisionPage() {
  const user = await requireOnboardedUser();
  const [queue, taxonomy, overview] = await Promise.all([
    getRevisionQueue(user.id),
    getTaxonomy(),
    getLearnOverview(user.id),
  ]);

  return (
    <>
      <PageHeader
        eyebrow="Learn"
        title="Revision centre"
        description="Spaced repetition for everything you have learned — graded honestly, scheduled automatically."
        backHref="/learn"
        backLabel="Learn"
      />

      {overview.dueCards > 0 || overview.dueMistakes > 0 ? (
        <Card className="mb-5 flex flex-wrap items-center gap-3 p-4">
          <p className="text-sm text-fg-muted">Also due today:</p>
          {overview.dueCards > 0 ? (
            <Link href="/learn/flashcards?mode=review" className={buttonStyles({ variant: "outline", size: "sm" })}>
              <Shapes className="h-4 w-4" /> {overview.dueCards} flashcards
            </Link>
          ) : null}
          {overview.dueMistakes > 0 ? (
            <Link href="/practice/new?mode=mistake&count=10" className={buttonStyles({ variant: "outline", size: "sm" })}>
              <Bug className="h-4 w-4" /> {overview.dueMistakes} mistakes
            </Link>
          ) : null}
        </Card>
      ) : null}

      <RevisionCentre
        due={queue.due}
        upcoming={queue.upcoming}
        taxonomy={{
          subjects: taxonomy.subjects.map((s) => ({ id: s.id, name: s.name })),
          chapters: taxonomy.chapters.map((c) => ({ id: c.id, name: c.name, subjectId: c.subjectId })),
        }}
      />
    </>
  );
}
