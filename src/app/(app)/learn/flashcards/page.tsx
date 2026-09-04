import type { Metadata } from "next";
import { requireOnboardedUser } from "@/lib/auth/session";
import { getFlashcardData } from "@/lib/queries/learn";
import { getTaxonomy } from "@/lib/questions/service";
import { PageHeader } from "@/components/layout/page-header";
import { FlashcardsWorkspace } from "@/components/learn/flashcards-workspace";

export const metadata: Metadata = { title: "Flashcards" };
export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function FlashcardsPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireOnboardedUser();
  const params = await searchParams;
  const mode = Array.isArray(params.mode) ? params.mode[0] : params.mode;

  const [data, taxonomy] = await Promise.all([getFlashcardData(user.id), getTaxonomy()]);

  return (
    <>
      <PageHeader
        eyebrow="Learn"
        title="Flashcards"
        description="Active recall with spaced repetition — cards come back exactly when you are about to forget them."
        backHref="/learn"
        backLabel="Learn"
      />
      <FlashcardsWorkspace
        decks={data.decks}
        cards={data.cards}
        subjects={taxonomy.subjects.map((subject) => ({ id: subject.id, name: subject.name }))}
        startInReview={mode === "review" && data.dueCards.length > 0}
      />
    </>
  );
}
