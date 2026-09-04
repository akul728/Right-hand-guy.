"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { FileQuestion, Loader2, NotebookPen, Search, Shapes, ListChecks, LibraryBig, Network } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils/cn";

type SearchResult = {
  type: "question" | "note" | "flashcard" | "task" | "chapter" | "topic" | "mind-map";
  id: string;
  title: string;
  subtitle?: string;
  href: string;
};

const typeMeta: Record<SearchResult["type"], { label: string; icon: React.ElementType }> = {
  question: { label: "Questions", icon: FileQuestion },
  note: { label: "Notes", icon: NotebookPen },
  flashcard: { label: "Flashcards", icon: Shapes },
  task: { label: "Tasks", icon: ListChecks },
  chapter: { label: "Chapters", icon: LibraryBig },
  topic: { label: "Topics", icon: LibraryBig },
  "mind-map": { label: "Mind maps", icon: Network },
};

export function GlobalSearch({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [query, setQuery] = React.useState("");
  const [results, setResults] = React.useState<SearchResult[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [activeIndex, setActiveIndex] = React.useState(0);

  React.useEffect(() => {
    if (!open) {
      setQuery("");
      setResults([]);
      return;
    }
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, { signal: controller.signal });
        if (!res.ok) throw new Error("Search failed");
        const data = (await res.json()) as { results: SearchResult[] };
        setResults(data.results);
        setActiveIndex(0);
      } catch (error) {
        if ((error as Error).name !== "AbortError") setResults([]);
      } finally {
        setLoading(false);
      }
    }, 220);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [query, open]);

  const go = React.useCallback(
    (result: SearchResult) => {
      onClose();
      router.push(result.href);
    },
    [onClose, router],
  );

  const grouped = React.useMemo(() => {
    const map = new Map<SearchResult["type"], SearchResult[]>();
    for (const r of results) {
      map.set(r.type, [...(map.get(r.type) ?? []), r]);
    }
    return [...map.entries()];
  }, [results]);

  return (
    <Modal open={open} onClose={onClose} size="lg">
      <div
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActiveIndex((i) => Math.min(i + 1, results.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActiveIndex((i) => Math.max(i - 1, 0));
          } else if (e.key === "Enter" && results[activeIndex]) {
            e.preventDefault();
            go(results[activeIndex]);
          }
        }}
      >
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-subtle" aria-hidden />
          <Input
            data-autofocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search questions, notes, flashcards, chapters, tasks…"
            className="pl-10"
            aria-label="Search"
          />
          {loading ? (
            <Loader2 className="absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-fg-subtle" aria-hidden />
          ) : null}
        </div>

        <div className="mt-4 max-h-[52vh] overflow-y-auto scrollbar-thin">
          {query.trim().length < 2 ? (
            <p className="py-8 text-center text-sm text-fg-subtle">
              Type at least 2 characters. Search covers your questions, notes, flashcards, tasks, mind maps and the
              syllabus.
            </p>
          ) : !loading && results.length === 0 ? (
            <p className="py-8 text-center text-sm text-fg-subtle">No matches for “{query.trim()}”.</p>
          ) : (
            <div className="space-y-4">
              {grouped.map(([type, items]) => {
                const meta = typeMeta[type];
                return (
                  <div key={type}>
                    <p className="mb-1.5 px-1 text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
                      {meta.label}
                    </p>
                    <ul className="space-y-1">
                      {items.map((result) => {
                        const idx = results.indexOf(result);
                        return (
                          <li key={`${result.type}-${result.id}`}>
                            <button
                              type="button"
                              onClick={() => go(result)}
                              onMouseEnter={() => setActiveIndex(idx)}
                              className={cn(
                                "flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors",
                                idx === activeIndex ? "bg-surface-3" : "hover:bg-surface-2",
                              )}
                            >
                              <meta.icon className="mt-0.5 h-4 w-4 shrink-0 text-fg-subtle" aria-hidden />
                              <span className="min-w-0">
                                <span className="block truncate text-sm font-medium text-fg">{result.title}</span>
                                {result.subtitle ? (
                                  <span className="block truncate text-xs text-fg-subtle">{result.subtitle}</span>
                                ) : null}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
