"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Filter, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { cn } from "@/lib/utils/cn";
import { DIFFICULTIES, EXAMS, QUESTION_TYPES } from "@/lib/config";

export type TaxonomyOption = { id: string; name: string; code?: string; subjectId?: string };

export type FilterTaxonomy = {
  subjects: TaxonomyOption[];
  chapters: (TaxonomyOption & { subjectId: string })[];
  years: number[];
};

const KEYS = ["exam", "subject", "chapter", "difficulty", "type", "year", "source", "q"] as const;

export function QuestionFilterBar({
  taxonomy,
  showSource = true,
  resultCount,
}: {
  taxonomy: FilterTaxonomy;
  showSource?: boolean;
  resultCount?: number;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [open, setOpen] = React.useState(false);
  const [search, setSearch] = React.useState(searchParams.get("q") ?? "");

  const current = React.useMemo(() => {
    const entries: Record<string, string> = {};
    for (const key of KEYS) entries[key] = searchParams.get(key) ?? "";
    return entries;
  }, [searchParams]);

  const activeCount = KEYS.filter((key) => key !== "q" && current[key] && current[key] !== "all").length;

  const update = React.useCallback(
    (patch: Record<string, string | null>) => {
      const params = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(patch)) {
        if (!value || value === "all") params.delete(key);
        else params.set(key, value);
      }
      params.delete("page");
      router.push(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  // Debounced search
  React.useEffect(() => {
    const currentQ = searchParams.get("q") ?? "";
    if (search === currentQ) return;
    const timer = window.setTimeout(() => update({ q: search || null }), 400);
    return () => window.clearTimeout(timer);
  }, [search, searchParams, update]);

  const chapters = current.subject
    ? taxonomy.chapters.filter((chapter) => {
        const subject = taxonomy.subjects.find((s) => s.code === current.subject || s.id === current.subject);
        return subject ? chapter.subjectId === subject.id : true;
      })
    : taxonomy.chapters;

  const clearAll = () => {
    router.push(pathname, { scroll: false });
    setSearch("");
  };

  return (
    <div className="mb-5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 sm:max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-subtle" aria-hidden />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search questions…"
            aria-label="Search questions"
            className="pl-9"
          />
          {search ? (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-fg-subtle hover:text-fg"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>

        <Button variant={open ? "soft" : "outline"} onClick={() => setOpen((v) => !v)} aria-expanded={open}>
          <Filter className="h-4 w-4" />
          Filters
          {activeCount > 0 ? (
            <span className="ml-1 rounded-full bg-brand px-1.5 text-[11px] font-semibold text-white">{activeCount}</span>
          ) : null}
        </Button>

        {typeof resultCount === "number" ? (
          <p className="ml-auto text-sm text-fg-muted">
            <span className="font-semibold text-fg">{resultCount.toLocaleString()}</span> questions
          </p>
        ) : null}
      </div>

      <div className={cn("grid-auto-fit mt-3 gap-2", open ? "grid" : "hidden")}>
        <Select
          aria-label="Exam"
          value={current.exam || "all"}
          onChange={(e) => update({ exam: e.target.value })}
        >
          <option value="all">All exams</option>
          {EXAMS.map((exam) => (
            <option key={exam.value} value={exam.value}>
              {exam.label}
            </option>
          ))}
        </Select>

        <Select
          aria-label="Subject"
          value={current.subject || "all"}
          onChange={(e) => update({ subject: e.target.value, chapter: null })}
        >
          <option value="all">All subjects</option>
          {taxonomy.subjects.map((subject) => (
            <option key={subject.id} value={subject.code ?? subject.id}>
              {subject.name}
            </option>
          ))}
        </Select>

        <Select
          aria-label="Chapter"
          value={current.chapter || "all"}
          onChange={(e) => update({ chapter: e.target.value })}
        >
          <option value="all">All chapters</option>
          {chapters.map((chapter) => (
            <option key={chapter.id} value={chapter.id}>
              {chapter.name}
            </option>
          ))}
        </Select>

        <Select
          aria-label="Difficulty"
          value={current.difficulty || "all"}
          onChange={(e) => update({ difficulty: e.target.value })}
        >
          <option value="all">Any difficulty</option>
          {DIFFICULTIES.map((difficulty) => (
            <option key={difficulty} value={difficulty} className="capitalize">
              {difficulty[0].toUpperCase() + difficulty.slice(1)}
            </option>
          ))}
        </Select>

        <Select aria-label="Question type" value={current.type || "all"} onChange={(e) => update({ type: e.target.value })}>
          <option value="all">Any type</option>
          {QUESTION_TYPES.map((type) => (
            <option key={type.value} value={type.value}>
              {type.label}
            </option>
          ))}
        </Select>

        {taxonomy.years.length > 0 ? (
          <Select aria-label="Year" value={current.year || "all"} onChange={(e) => update({ year: e.target.value })}>
            <option value="all">Any year</option>
            {taxonomy.years.map((year) => (
              <option key={year} value={String(year)}>
                {year}
              </option>
            ))}
          </Select>
        ) : null}

        {showSource ? (
          <Select aria-label="Source" value={current.source || "all"} onChange={(e) => update({ source: e.target.value })}>
            <option value="all">Any source</option>
            <option value="pyq">Previous year</option>
            <option value="imported">Imported</option>
            <option value="demo">Demo / practice</option>
            <option value="ai">AI generated</option>
          </Select>
        ) : null}

        {activeCount > 0 || search ? (
          <Button variant="ghost" onClick={clearAll}>
            <X className="h-4 w-4" /> Clear all
          </Button>
        ) : null}
      </div>
    </div>
  );
}
