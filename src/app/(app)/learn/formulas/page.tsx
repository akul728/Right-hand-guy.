import type { Metadata } from "next";
import { and, eq } from "drizzle-orm";
import { requireOnboardedUser } from "@/lib/auth/session";
import { getFormulaSheet } from "@/lib/queries/learn";
import { getTaxonomy } from "@/lib/questions/service";
import { getDb } from "@/lib/db";
import { bookmarks } from "@/lib/db/schema";
import { PageHeader } from "@/components/layout/page-header";
import { FormulaSheet } from "@/components/learn/formula-sheet";

export const metadata: Metadata = { title: "Formula sheets" };
export const dynamic = "force-dynamic";

export default async function FormulasPage() {
  const user = await requireOnboardedUser();
  const db = await getDb();

  const [formulas, taxonomy, saved] = await Promise.all([
    getFormulaSheet(user.id),
    getTaxonomy(),
    db
      .select({ itemId: bookmarks.itemId })
      .from(bookmarks)
      .where(and(eq(bookmarks.userId, user.id), eq(bookmarks.itemType, "formula"))),
  ]);

  return (
    <>
      <PageHeader
        eyebrow="Learn"
        title="Formula sheets"
        description="Every formula in your bank, grouped by chapter, searchable, and tracked as you revise."
        backHref="/learn"
        backLabel="Learn"
      />
      <FormulaSheet
        formulas={formulas.map((formula) => ({ ...formula, tags: formula.tags ?? [] }))}
        subjects={taxonomy.subjects.map((subject) => ({ code: subject.code, name: subject.name }))}
        bookmarkedIds={saved.map((row) => row.itemId)}
      />
    </>
  );
}
