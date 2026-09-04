import Link from "next/link";
import type { Metadata } from "next";
import { Brain } from "lucide-react";
import { requireOnboardedUser } from "@/lib/auth/session";
import { getConceptCatalogue } from "@/lib/queries/learn";
import { getTaxonomy } from "@/lib/questions/service";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/states";
import { cn } from "@/lib/utils/cn";
import { subjectTheme } from "@/lib/config";

export const metadata: Metadata = { title: "Concept explainer" };
export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function ConceptsPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireOnboardedUser();
  const params = await searchParams;
  const subject = (Array.isArray(params.subject) ? params.subject[0] : params.subject) ?? "all";

  const [catalogue, taxonomy] = await Promise.all([getConceptCatalogue(user.id, subject), getTaxonomy()]);

  const grouped = new Map<string, typeof catalogue>();
  for (const chapter of catalogue) {
    const list = grouped.get(chapter.subjectCode) ?? [];
    list.push(chapter);
    grouped.set(chapter.subjectCode, list);
  }

  return (
    <>
      <PageHeader
        eyebrow="Learn"
        title="Concept explainer"
        description="Every chapter in the syllabus, with your own accuracy against it and everything attached to it."
        backHref="/learn"
        backLabel="Learn"
      />

      <div className="mb-5 flex flex-wrap gap-1.5">
        <Chip href="/learn/concepts" active={subject === "all"} label="All subjects" />
        {taxonomy.subjects.map((item) => (
          <Chip
            key={item.id}
            href={`/learn/concepts?subject=${item.code}`}
            active={subject === item.code}
            label={item.name}
          />
        ))}
      </div>

      {catalogue.length === 0 ? (
        <EmptyState
          icon={Brain}
          title="No chapters found"
          description="The syllabus taxonomy is empty. Seed or import chapters to see them here."
        />
      ) : (
        <div className="space-y-6">
          {[...grouped.entries()].map(([code, chapters]) => (
            <section key={code}>
              <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold">
                <span className={cn("h-2 w-2 rounded-full", subjectTheme(code).dot)} aria-hidden />
                {chapters[0].subjectName}
                <span className="font-normal text-fg-subtle">({chapters.length} chapters)</span>
              </h2>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {chapters.map((chapter) => (
                  <Link
                    key={chapter.id}
                    href={`/learn/concepts/${code}/${chapter.slug}`}
                    className="group rounded-xl border border-line bg-surface p-3.5 transition-all hover:border-line-strong hover:bg-surface-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium text-fg group-hover:text-brand">{chapter.name}</p>
                      {chapter.accuracy !== null ? (
                        <Badge
                          tone={chapter.accuracy >= 75 ? "success" : chapter.accuracy >= 55 ? "warning" : "danger"}
                        >
                          {Math.round(chapter.accuracy)}%
                        </Badge>
                      ) : (
                        <Badge tone="neutral">New</Badge>
                      )}
                    </div>
                    <p className="mt-1.5 text-xs text-fg-muted">
                      Class {chapter.classLevel} · {chapter.questionCount} questions · {chapter.formulaCount} formulas
                    </p>
                    {chapter.attempts > 0 ? (
                      <p className="mt-1 text-[11px] text-fg-subtle">{chapter.attempts} attempts so far</p>
                    ) : null}
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  );
}

function Chip({ href, active, label }: { href: string; active: boolean; label: string }) {
  return (
    <Link
      href={href}
      className={cn(
        "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
        active ? "border-brand bg-brand text-white" : "border-line bg-surface text-fg-muted hover:text-fg",
      )}
    >
      {label}
    </Link>
  );
}
