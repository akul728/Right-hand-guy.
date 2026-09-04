"use client";

import * as React from "react";
import { Check, Copy, Search, Star } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { markFormulaRevised } from "@/lib/actions/formulas";
import { toggleBookmark } from "@/lib/actions/practice";
import { cn } from "@/lib/utils/cn";
import { subjectTheme } from "@/lib/config";
import { relativeTime } from "@/lib/utils/format";

export type FormulaRow = {
  id: string;
  title: string;
  expression: string;
  description: string | null;
  topic: string | null;
  tags: string[];
  source: string;
  subjectCode: string;
  subjectName: string;
  chapterName: string | null;
  timesRevised: number | null;
  lastRevisedAt: Date | string | null;
};

export function FormulaSheet({
  formulas,
  subjects,
  bookmarkedIds,
}: {
  formulas: FormulaRow[];
  subjects: { code: string; name: string }[];
  bookmarkedIds: string[];
}) {
  const { toast } = useToast();
  const [search, setSearch] = React.useState("");
  const [subject, setSubject] = React.useState("all");
  const [saved, setSaved] = React.useState<Set<string>>(new Set(bookmarkedIds));
  const [revised, setRevised] = React.useState<Record<string, number>>(
    Object.fromEntries(formulas.filter((f) => f.timesRevised).map((f) => [f.id, f.timesRevised as number])),
  );
  const [copied, setCopied] = React.useState<string | null>(null);

  const filtered = formulas.filter((formula) => {
    if (subject !== "all" && formula.subjectCode !== subject) return false;
    if (!search) return true;
    const term = search.toLowerCase();
    return (
      formula.title.toLowerCase().includes(term) ||
      formula.expression.toLowerCase().includes(term) ||
      (formula.description ?? "").toLowerCase().includes(term) ||
      (formula.chapterName ?? "").toLowerCase().includes(term)
    );
  });

  const grouped = new Map<string, FormulaRow[]>();
  for (const formula of filtered) {
    const key = `${formula.subjectName}|${formula.chapterName ?? formula.topic ?? "General"}`;
    const list = grouped.get(key) ?? [];
    list.push(formula);
    grouped.set(key, list);
  }

  const copy = async (formula: FormulaRow) => {
    try {
      await navigator.clipboard.writeText(`${formula.title}: ${formula.expression}`);
      setCopied(formula.id);
      window.setTimeout(() => setCopied(null), 1500);
    } catch {
      toast({ title: "Could not copy", description: "Your browser blocked clipboard access.", tone: "error" });
    }
  };

  const markRevised = async (formula: FormulaRow) => {
    const result = await markFormulaRevised(formula.id);
    if (!result.ok) {
      toast({ title: result.error, tone: "error" });
      return;
    }
    setRevised((prev) => ({ ...prev, [formula.id]: result.data.timesRevised }));
    toast({ title: "Marked as revised", description: `${formula.title} — ${result.data.timesRevised}× so far.` });
  };

  const bookmark = async (formula: FormulaRow) => {
    const next = new Set(saved);
    const isSaved = next.has(formula.id);
    if (isSaved) next.delete(formula.id);
    else next.add(formula.id);
    setSaved(next);
    const result = await toggleBookmark("formula", formula.id, formula.title);
    if (!result.ok) {
      toast({ title: result.error, tone: "error" });
      setSaved(new Set(saved));
    }
  };

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 sm:max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-subtle" aria-hidden />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search formulas…"
            aria-label="Search formulas"
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Chip active={subject === "all"} onClick={() => setSubject("all")} label="All" />
          {subjects.map((item) => (
            <Chip
              key={item.code}
              active={subject === item.code}
              onClick={() => setSubject(item.code)}
              label={item.name}
            />
          ))}
        </div>
        <p className="ml-auto text-sm text-fg-muted">
          <span className="font-semibold text-fg">{filtered.length}</span> formulas
        </p>
      </div>

      {filtered.length === 0 ? (
        <EmptyState title="No formulas match" description="Try a different search term or subject." />
      ) : (
        <div className="space-y-5">
          {[...grouped.entries()].map(([key, rows]) => {
            const [subjectName, chapterName] = key.split("|");
            return (
              <section key={key}>
                <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold">
                  <span className={cn("h-2 w-2 rounded-full", subjectTheme(rows[0].subjectCode).dot)} aria-hidden />
                  {subjectName}
                  <span className="text-fg-subtle">· {chapterName}</span>
                </h2>
                <div className="grid gap-2 md:grid-cols-2">
                  {rows.map((formula) => (
                    <Card key={formula.id} className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-fg">{formula.title}</p>
                        <div className="flex shrink-0 gap-0.5">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label="Copy formula"
                            onClick={() => void copy(formula)}
                          >
                            {copied === formula.id ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={saved.has(formula.id) ? "Remove bookmark" : "Bookmark formula"}
                            aria-pressed={saved.has(formula.id)}
                            onClick={() => void bookmark(formula)}
                          >
                            <Star className={cn("h-3.5 w-3.5", saved.has(formula.id) && "fill-current text-amber-500")} />
                          </Button>
                        </div>
                      </div>

                      <p className="mt-2 overflow-x-auto rounded-lg bg-surface-2 px-3 py-2.5 font-mono text-sm text-fg">
                        {formula.expression}
                      </p>

                      {formula.description ? (
                        <p className="mt-2 text-xs leading-relaxed text-fg-muted">{formula.description}</p>
                      ) : null}

                      <div className="mt-3 flex flex-wrap items-center gap-1.5">
                        {formula.topic ? <Badge tone="neutral">{formula.topic}</Badge> : null}
                        {revised[formula.id] ? (
                          <Badge tone="success">Revised {revised[formula.id]}×</Badge>
                        ) : null}
                        {formula.lastRevisedAt && !revised[formula.id] ? (
                          <span className="text-[11px] text-fg-subtle">last {relativeTime(formula.lastRevisedAt)}</span>
                        ) : null}
                        <Button
                          variant="ghost"
                          size="sm"
                          className="ml-auto"
                          onClick={() => void markRevised(formula)}
                        >
                          <Check className="h-3.5 w-3.5" /> I know this
                        </Button>
                      </div>
                    </Card>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}

function Chip({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
        active ? "border-brand bg-brand text-white" : "border-line bg-surface text-fg-muted hover:text-fg",
      )}
    >
      {label}
    </button>
  );
}
