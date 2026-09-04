import Link from "next/link";
import type { Metadata } from "next";
import { Play, Star } from "lucide-react";
import { requireOnboardedUser } from "@/lib/auth/session";
import { getBookmarkedQuestions } from "@/lib/queries/practice";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Badge, DifficultyBadge, SourceBadge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import { BookmarkToggle } from "@/components/practice/bookmark-toggle";
import { relativeTime } from "@/lib/utils/format";

export const metadata: Metadata = { title: "Saved questions" };
export const dynamic = "force-dynamic";

export default async function BookmarksPage() {
  const user = await requireOnboardedUser();
  const items = await getBookmarkedQuestions(user.id);

  return (
    <>
      <PageHeader
        eyebrow="Practice"
        title="Saved questions"
        description="Questions you bookmarked to come back to."
        backHref="/practice"
        backLabel="Practice"
        actions={
          items.length > 0 ? (
            <Link
              href={`/practice/new?strategy=bookmarks&count=${Math.min(20, items.length)}`}
              className={buttonStyles({ variant: "primary" })}
            >
              <Play className="h-4 w-4" /> Practise saved
            </Link>
          ) : null
        }
      />

      {items.length === 0 ? (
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
