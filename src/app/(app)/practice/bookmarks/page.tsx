import Link from "next/link";
import type { Metadata } from "next";
import { FlaskConical, Play, Star } from "lucide-react";
import { requireOnboardedUser } from "@/lib/auth/session";
import { getBookmarkedFormulas, getBookmarkedQuestions } from "@/lib/queries/practice";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Badge, DifficultyBadge, SourceBadge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import { BookmarkToggle } from "@/components/practice/bookmark-toggle";
import { FormulaBookmarkToggle } from "@/components/practice/formula-bookmark-toggle";
import { relativeTime } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";
import { subjectTheme } from "@/lib/config";

export const metadata: Metadata = { title: "Saved" };
export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function BookmarksPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireOnboardedUser();
  const params = await searchParams;
  const tab = (Array.isArray(params.tab) ? params.tab[0] : params.tab) ?? "questions";

  const [items, savedFormulas] = await Promise.all([
    getBookmarkedQuestions(user.id),
    getBookmarkedFormulas(user.id),
  ]);

  const showFormulas = tab === "formulas";

  return (
    <>
      <PageHeader
        eyebrow="Practice"
        title="Saved"
        description="Questions and formulas you starred to come back to."
        backHref="/practice"
        backLabel="Practice"
        actions={
          items.length > 0 && !showFormulas ? (
            <Link
              href={`/practice/new?strategy=bookmarks&count=${Math.min(20, items.length)}`}
              className={buttonStyles({ variant: "primary" })}
            >
              <Play className="h-4 w-4" /> Practise saved
            </Link>
          ) : null
        }
      />

      <div className="mb-4 flex flex-wrap gap-1.5">
        {[
          { value: "questions", label: `Questions (${items.length})` },
          { value: "formulas", label: `Formulas (${savedFormulas.length})` },
        ].map((item) => (
          <Link
            key={item.value}
            href={`/practice/bookmarks?tab=${item.value}`}
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
              tab === item.value
                ? "border-brand bg-brand text-white"
                : "border-line bg-surface text-fg-muted hover:text-fg",
            )}
          >
            {item.label}
          </Link>
        ))}
      </div>

      {showFormulas ? (
        savedFormulas.length === 0 ? (
          <EmptyState
            icon={FlaskConical}
            title="No saved formulas"
            description="Star a formula on the formula sheet and it will be waiting here."
            actionLabel="Open formula sheets"
            actionHref="/learn/formulas"
          />
        ) : (
          <div className="grid gap-2 md:grid-cols-2">
            {savedFormulas.map((formula) => (
              <Card key={formula.bookmarkId} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{formula.title}</p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-fg-muted">
                      <span className={cn("h-1.5 w-1.5 rounded-full", subjectTheme(formula.subjectCode).dot)} aria-hidden />
                      {formula.subjectName}
                      {formula.chapterName ? ` · ${formula.chapterName}` : ""}
                    </p>
                  </div>
                  <FormulaBookmarkToggle formulaId={formula.id} title={formula.title} />
                </div>
                <p className="mt-2 overflow-x-auto rounded-lg bg-surface-2 px-3 py-2.5 font-mono text-sm">
                  {formula.expression}
                </p>
                {formula.description ? (
                  <p className="mt-2 text-xs leading-relaxed text-fg-muted">{formula.description}</p>
                ) : null}
                <p className="mt-2 text-[11px] text-fg-subtle">saved {relativeTime(formula.createdAt)}</p>
              </Card>
            ))}
          </div>
        )
      ) : items.length === 0 ? (
        <EmptyState
          icon={Star}
          title="Nothing saved yet"
          description="Tap the star on any question while practising and it will land here."
          actionLabel="Browse the question bank"
          actionHref="/practice/questions"
        />
      ) : (
        <Card className="overflow-hidden">
          <ul>
            {items.map((item) => (
              <li key={item.bookmarkId} className="group relative border-b border-line last:border-0">
                <div className="flex items-start gap-3 p-4 transition-colors hover:bg-surface-2">
                  <div className="min-w-0 flex-1">
                    <div className="mb-2 flex flex-wrap items-center gap-1.5">
                      <Badge tone="brand">{item.subjectName}</Badge>
                      {item.chapterName ? <Badge tone="neutral">{item.chapterName}</Badge> : null}
                      <DifficultyBadge difficulty={item.difficulty} />
                      <SourceBadge sourceType={item.sourceType} />
                      <span className="text-xs text-fg-subtle">saved {relativeTime(item.createdAt)}</span>
                    </div>
                    <Link href={`/practice/question/${item.id}`} className="block">
                      <p className="line-clamp-2 text-sm leading-relaxed text-fg group-hover:text-brand">
                        {item.questionText}
                      </p>
                      <span className="absolute inset-0" aria-hidden />
                    </Link>
                  </div>
                  <BookmarkToggle questionId={item.id} initial />
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
