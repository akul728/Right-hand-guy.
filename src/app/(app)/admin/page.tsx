import Link from "next/link";
import type { Metadata } from "next";
import { Database, Flag, LibraryBig, Users } from "lucide-react";
import { requireAdmin } from "@/lib/auth/session";
import { getAdminOverview } from "@/lib/queries/admin";
import { PageHeader } from "@/components/layout/page-header";
import { Card, SectionHeading } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { ImportPanel } from "@/components/admin/import-panel";
import { ReportQueue } from "@/components/admin/report-queue";
import { relativeTime } from "@/lib/utils/format";

export const metadata: Metadata = { title: "Admin" };
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  await requireAdmin();
  const data = await getAdminOverview();

  const stats = [
    { label: "Questions", value: data.bank.total, sub: `${data.bank.active} live`, icon: LibraryBig },
    { label: "Imported", value: data.bank.imported, sub: `${data.bank.demo} demo`, icon: Database },
    { label: "Open reports", value: data.openReports, sub: "flagged by students", icon: Flag },
    { label: "Accounts", value: data.users.total, sub: `${data.users.admins} admin`, icon: Users },
  ];

  return (
    <>
      <PageHeader
        eyebrow="Administration"
        title="Question bank"
        description="Import, review and curate the content every student practises against."
        actions={
          <Link href="/admin/questions" className={buttonStyles({ variant: "outline" })}>
            <LibraryBig className="h-4 w-4" /> Manage questions
          </Link>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.label} className="p-4">
            <stat.icon className="h-4 w-4 text-brand" aria-hidden />
            <p className="mt-2 text-2xl font-semibold tabular-nums">{stat.value}</p>
            <p className="text-xs text-fg-muted">{stat.label}</p>
            <p className="text-xs text-fg-subtle">{stat.sub}</p>
          </Card>
        ))}
      </div>

      {data.bank.pyq === 0 ? (
        <Card className="mt-5 border-amber-200 bg-amber-50/60 p-4 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/5 dark:text-amber-200">
          <p className="font-semibold">No dated past-paper questions in the bank.</p>
          <p className="mt-1 text-xs leading-relaxed">
            Everything currently loaded is demo or imported content without a year, and the app labels it that way to
            students. Import a licensed dataset with a <code className="font-mono">year</code> column to enable genuine
            PYQ browsing.
          </p>
        </Card>
      ) : null}

      <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          <ImportPanel />

          <Card className="p-5">
            <SectionHeading title="Recent imports" className="mb-3" />
            {data.batches.length === 0 ? (
              <p className="text-sm text-fg-muted">Nothing imported yet.</p>
            ) : (
              <ul className="space-y-2">
                {data.batches.map((batch) => (
                  <li key={batch.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{batch.filename}</p>
                      <p className="text-xs text-fg-subtle">
                        {relativeTime(batch.createdAt)} · {batch.format.toUpperCase()}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <Badge tone="success">{batch.inserted} added</Badge>
                      {batch.duplicates > 0 ? <Badge tone="neutral">{batch.duplicates} dupes</Badge> : null}
                      {batch.failed > 0 ? <Badge tone="danger">{batch.failed} failed</Badge> : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="p-5">
            <SectionHeading title="Bank by subject" className="mb-3" />
            <ul className="space-y-2 text-sm">
              {data.bySubject.map((subject) => (
                <li key={subject.code} className="flex items-center justify-between gap-2">
                  <span className="text-fg-muted">{subject.name}</span>
                  <span className="tabular-nums">
                    <span className="font-medium">{subject.active}</span>
                    <span className="text-fg-subtle"> / {subject.total}</span>
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-fg-subtle">{data.attempts} total attempts recorded across all accounts.</p>
          </Card>

          <ReportQueue reports={data.reports} />
        </div>
      </div>
    </>
  );
}
