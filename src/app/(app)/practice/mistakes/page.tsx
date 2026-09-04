import Link from "next/link";
import type { Metadata } from "next";
import { Bug, Play } from "lucide-react";
import { requireOnboardedUser } from "@/lib/auth/session";
import { getMistakeBook, getFilterTaxonomy } from "@/lib/queries/practice";
import { getMistakeBreakdown } from "@/lib/analytics/stats";
import { PageHeader } from "@/components/layout/page-header";
import { Card, SectionHeading } from "@/components/ui/card";
import { buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import { MistakeCard } from "@/components/practice/mistake-card";
import { MISTAKE_TYPES } from "@/lib/config";
import { cn } from "@/lib/utils/cn";

export const metadata: Metadata = { title: "Mistake book" };
export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function single(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value || undefined;
}

export default async function MistakesPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireOnboardedUser();
  const params = await searchParams;
  const status = single(params.status) ?? "active";
  const subject = single(params.subject) ?? "all";
  const type = single(params.type) ?? "all";

  const [entries, taxonomy, breakdown] = await Promise.all([
    getMistakeBook(user.id, { status, subject, type }),
    getFilterTaxonomy(),
    getMistakeBreakdown(user.id),
  ]);

  const buildHref = (patch: Record<string, string>) => {
    const search = new URLSearchParams({ status, subject, type, ...patch });
    for (const [key, value] of [...search.entries()]) if (value === "all") search.delete(key);
    const query = search.toString();
    return query ? `/practice/mistakes?${query}` : "/practice/mistakes";
  };

  return (
    <>
      <PageHeader
        eyebrow="Practice"
        title="Mistake book"
        description="Every question you got wrong, why you got it wrong, and whether you have actually fixed it."
        backHref="/practice"
        backLabel="Practice"
        actions={
          entries.length > 0 ? (
            <Link href="/practice/new?mode=mistake&count=10" className={buttonStyles({ variant: "primary" })}>
              <Play className="h-4 w-4" /> Practise these
            </Link>
          ) : null
        }
      />

      <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
        <div>
          <div className="mb-4 flex flex-wrap gap-1.5">
            <FilterChip href={buildHref({ status: "active" })} active={status === "active"} label="Active" />
            <FilterChip href={buildHref({ status: "revised" })} active={status === "revised"} label="Revised" />
            <FilterChip href={buildHref({ status: "all" })} active={status === "all"} label="All" />
          </div>

          <div className="mb-4 flex flex-wrap gap-1.5">
            <FilterChip href={buildHref({ subject: "all" })} active={subject === "all"} label="All subjects" />
            {taxonomy.subjects.map((item) => (
              <FilterChip
                key={item.id}
                href={buildHref({ subject: item.code ?? item.id })}
                active={subject === item.code}
                label={item.name}
              />
            ))}
          </div>

          {entries.length === 0 ? (
            <EmptyState
              icon={Bug}
              title={status === "active" ? "No active mistakes" : "Nothing here"}
              description={
                status === "active"
                  ? "Either you have not practised yet, or you have revised everything. Both are fine — keep solving."
                  : "Try a different filter."
              }
              actionLabel="Start practising"
              actionHref="/practice/new"
            />
          ) : (
            <ul className="space-y-3">
              {entries.map((entry) => (
                <MistakeCard key={entry.id} entry={entry} />
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-5">
          <Card className="p-5">
            <SectionHeading title="Why you lose marks" description="Tagged from your own attempts." className="mb-3" />
            {breakdown.length === 0 ? (
              <p className="text-sm text-fg-muted">
                Tag a few mistakes with a reason and this breakdown will tell you whether you have a concept problem or
                a carelessness problem.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {breakdown.map((row) => {
                  const total = breakdown.reduce((sum, r) => sum + r.count, 0);
                  const pct = Math.round((row.count / total) * 100);
                  const label = MISTAKE_TYPES.find((t) => t.value === row.type)?.label ?? row.type;
                  return (
                    <li key={row.type}>
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <Link href={buildHref({ type: row.type })} className="font-medium text-fg hover:text-brand">
                          {label}
                        </Link>
                        <span className="tabular-nums text-fg-muted">
                          {row.count} · {pct}%
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-surface-3">
                        <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            {type !== "all" ? (
              <Link href={buildHref({ type: "all" })} className="mt-3 inline-block text-xs font-medium text-brand hover:underline">
                Clear type filter
              </Link>
            ) : null}
          </Card>

          <Card className="p-4">
            <p className="text-xs leading-relaxed text-fg-muted">
              A mistake leaves this book when you answer the same question correctly again — not when you simply read
              the solution. That keeps the count honest.
            </p>
          </Card>
        </div>
      </div>
    </>
  );
}

function FilterChip({ href, active, label }: { href: string; active: boolean; label: string }) {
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
