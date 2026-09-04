"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Star } from "lucide-react";
import { Badge, DifficultyBadge, SourceBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { toggleBookmark } from "@/lib/actions/practice";
import { cn } from "@/lib/utils/cn";
import type { QuestionListItem } from "@/lib/questions/service";

export function QuestionRow({ question }: { question: QuestionListItem }) {
  const { toast } = useToast();
  const [bookmarked, setBookmarked] = React.useState(question.bookmarked);
  const [pending, setPending] = React.useState(false);

  const onBookmark = async () => {
    setPending(true);
    const next = !bookmarked;
    setBookmarked(next);
    const result = await toggleBookmark("question", question.id);
    setPending(false);
    if (!result.ok) {
      setBookmarked(!next);
      toast({ title: result.error, tone: "error" });
    }
  };

  return (
    <li className="group relative border-b border-line last:border-0">
      <div className="flex items-start gap-3 p-4 transition-colors hover:bg-surface-2">
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex flex-wrap items-center gap-1.5">
            <Badge tone="brand">{question.subjectName}</Badge>
            {question.chapterName ? <Badge tone="neutral">{question.chapterName}</Badge> : null}
            <DifficultyBadge difficulty={question.difficulty} />
            {question.year ? <Badge tone="info">{question.year}</Badge> : null}
            <SourceBadge sourceType={question.sourceType} />
            {question.attempts > 0 ? (
              <Badge tone={question.lastCorrect ? "success" : "danger"}>
                {question.lastCorrect ? "Solved" : "Got it wrong"}
              </Badge>
            ) : null}
          </div>
          <Link href={`/practice/question/${question.id}`} className="block">
            <p className="line-clamp-2 text-sm leading-relaxed text-fg group-hover:text-brand">
              {question.questionText}
            </p>
            <span className="absolute inset-0" aria-hidden />
          </Link>
        </div>
        <button
          type="button"
          onClick={onBookmark}
          disabled={pending}
          aria-label={bookmarked ? "Remove bookmark" : "Bookmark question"}
          aria-pressed={bookmarked}
          className={cn(
            "relative z-10 rounded-lg p-2 transition-colors",
            bookmarked ? "text-amber-500" : "text-fg-subtle hover:bg-surface-3 hover:text-fg",
          )}
        >
          <Star className={cn("h-4 w-4", bookmarked && "fill-current")} />
        </button>
      </div>
    </li>
  );
}

export function Pagination({ page, pageSize, total }: { page: number; pageSize: number; total: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  if (totalPages <= 1) return null;

  const goTo = (nextPage: number) => {
    const params = new URLSearchParams(searchParams.toString());
    if (nextPage <= 1) params.delete("page");
    else params.set("page", String(nextPage));
    router.push(`${pathname}?${params.toString()}`, { scroll: true });
  };

  const windowStart = Math.max(1, Math.min(page - 2, totalPages - 4));
  const pages = Array.from({ length: Math.min(5, totalPages) }, (_, i) => windowStart + i).filter(
    (p) => p >= 1 && p <= totalPages,
  );

  return (
    <nav className="mt-5 flex items-center justify-between gap-2" aria-label="Pagination">
      <p className="text-xs text-fg-muted">
        Page {page} of {totalPages} · {total.toLocaleString()} results
      </p>
      <div className="flex items-center gap-1">
        <Button variant="outline" size="icon-sm" onClick={() => goTo(page - 1)} disabled={page <= 1} aria-label="Previous page">
          <ChevronLeft className="h-4 w-4" />
        </Button>
        {pages.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => goTo(p)}
            aria-current={p === page ? "page" : undefined}
            className={cn(
              "h-8 min-w-8 rounded-lg px-2 text-sm font-medium transition-colors",
              p === page ? "bg-brand text-white" : "text-fg-muted hover:bg-surface-3 hover:text-fg",
            )}
          >
            {p}
          </button>
        ))}
        <Button
          variant="outline"
          size="icon-sm"
          onClick={() => goTo(page + 1)}
          disabled={page >= totalPages}
          aria-label="Next page"
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </nav>
  );
}
