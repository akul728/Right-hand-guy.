import Link from "next/link";
import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/session";
import { getAdminQuestions } from "@/lib/queries/admin";
import { getTaxonomy } from "@/lib/questions/service";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import { QuestionManager } from "@/components/admin/question-manager";
import { cn } from "@/lib/utils/cn";

export const metadata: Metadata = { title: "Manage questions" };
export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function single(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function AdminQuestionsPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin();
  const params = await searchParams;

  const search = single(params.q) ?? "";
  const subject = single(params.subject) ?? "all";
  const status = single(params.status) ?? "all";
  const page = Math.max(1, Number(single(params.page) ?? 1) || 1);

  const [data, taxonomy] = await Promise.all([
    getAdminQuestions({ search, subject, status, page, pageSize: 25 }),
    getTaxonomy(),
  ]);

  const totalPages = Math.max(1, Math.ceil(data.total / data.pageSize));
  const buildHref = (overrides: Record<string, string | number>) => {
    const next = new URLSearchParams();
    if (search) next.set("q", search);
    if (subject !== "all") next.set("subject", subject);
    if (status !== "all") next.set("status", status);
    for (const [key, value] of Object.entries(overrides)) {
      if (value === "" || value === "all") next.delete(key);
      else next.set(key, String(value));
    }
    const query = next.toString();
    return `/admin/questions${query ? `?${query}` : ""}`;
  };

  return (
    <>
      <PageHeader
        eyebrow="Administration"
        title="Manage questions"
        description={`${data.total} questions match the current filters.`}
        backHref="/admin"
        backLabel="Admin"
      />

      <Card className="mb-4 p-4">
        <form className="flex flex-wrap items-end gap-2" action="/admin/questions" method="get">
          <label className="min-w-[200px] flex-1">
            <span className="mb-1 block text-xs font-medium text-fg-muted">Search question text</span>
            <input
              name="q"
              defaultValue={search}
              placeholder="e.g. impulse"
              className="h-10 w-full rounded-xl border border-line bg-surface px-3 text-sm outline-none focus:border-brand"
            />
          </label>
          <label>
            <span className="mb-1 block text-xs font-medium text-fg-muted">Subject</span>
            <select
              name="subject"
              defaultValue={subject}
              className="h-10 rounded-xl border border-line bg-surface px-3 text-sm outline-none focus:border-brand"
            >
              <option value="all">All subjects</option>
              {taxonomy.subjects.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="mb-1 block text-xs font-medium text-fg-muted">Status</span>
            <select
              name="status"
              defaultValue={status}
              className="h-10 rounded-xl border border-line bg-surface px-3 text-sm outline-none focus:border-brand"
            >
              <option value="all">All</option>
              <option value="active">Live only</option>
              <option value="hidden">Hidden only</option>
            </select>
          </label>
          <button type="submit" className={buttonStyles({ variant: "primary" })}>
            Apply filters
          </button>
          {search || subject !== "all" || status !== "all" ? (
            <Link href="/admin/questions" className={buttonStyles({ variant: "ghost" })}>
              Clear
            </Link>
          ) : null}
        </form>
      </Card>

      {data.rows.length === 0 ? (
        <EmptyState
          title="No questions match"
          description="Try clearing the filters, or import a dataset from the admin home page."
          actionLabel="Go to imports"
          actionHref="/admin"
        />
      ) : (
        <>
          <QuestionManager rows={data.rows} />

          {totalPages > 1 ? (
            <div className="mt-4 flex items-center justify-between gap-2">
              <Link
                href={buildHref({ page: Math.max(1, page - 1) })}
                className={cn(buttonStyles({ variant: "outline", size: "sm" }), page === 1 && "pointer-events-none opacity-50")}
              >
                Previous
              </Link>
              <span className="text-sm text-fg-muted">
                Page {page} of {totalPages}
              </span>
              <Link
                href={buildHref({ page: Math.min(totalPages, page + 1) })}
                className={cn(
                  buttonStyles({ variant: "outline", size: "sm" }),
                  page === totalPages && "pointer-events-none opacity-50",
                )}
              >
                Next
              </Link>
            </div>
          ) : null}
        </>
      )}
    </>
  );
}
