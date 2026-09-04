"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, EyeOff, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, SectionHeading } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { hideHeavilyReported, resolveReport } from "@/lib/actions/admin";
import { relativeTime } from "@/lib/utils/format";

export type ReportRow = {
  id: string;
  reason: string;
  details: string | null;
  status: string;
  createdAt: Date | string;
  questionId: string;
  questionText: string;
  subjectName: string | null;
};

export function ReportQueue({ reports }: { reports: ReportRow[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [busy, setBusy] = React.useState<string | null>(null);
  const [bulkPending, setBulkPending] = React.useState(false);

  const act = async (id: string, status: "resolved" | "dismissed") => {
    setBusy(id);
    const result = await resolveReport(id, status);
    setBusy(null);
    if (!result.ok) toast({ title: result.error, tone: "error" });
    else {
      toast({ title: result.message ?? "Done" });
      router.refresh();
    }
  };

  return (
    <Card className="p-5">
      <div className="flex items-center justify-between gap-2">
        <SectionHeading title="Reported questions" className="mb-0" />
        {reports.length > 0 ? (
          <Button
            variant="ghost"
            size="sm"
            loading={bulkPending}
            onClick={async () => {
              setBulkPending(true);
              const result = await hideHeavilyReported();
              setBulkPending(false);
              if (!result.ok) toast({ title: result.error, tone: "error" });
              else {
                toast({ title: result.message ?? "Done" });
                router.refresh();
              }
            }}
          >
            <EyeOff className="h-3.5 w-3.5" /> Hide repeat offenders
          </Button>
        ) : null}
      </div>

      {reports.length === 0 ? (
        <p className="mt-3 text-sm text-fg-muted">No open reports. Students can flag a question from any attempt.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {reports.map((report) => (
            <li key={report.id} className="rounded-xl border border-line p-3">
              <div className="flex items-start justify-between gap-2">
                <Badge tone="warning" className="capitalize">
                  {report.reason.replace(/-/g, " ")}
                </Badge>
                <span className="text-xs text-fg-subtle">{relativeTime(report.createdAt)}</span>
              </div>
              <Link
                href={`/practice/question/${report.questionId}`}
                className="mt-1.5 line-clamp-2 block text-sm font-medium hover:text-brand"
              >
                {report.questionText}
              </Link>
              {report.details ? <p className="mt-1 text-xs text-fg-muted">{report.details}</p> : null}
              <div className="mt-2 flex gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy === report.id}
                  onClick={() => void act(report.id, "resolved")}
                >
                  <Check className="h-3.5 w-3.5" /> Resolved
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={busy === report.id}
                  onClick={() => void act(report.id, "dismissed")}
                >
                  <X className="h-3.5 w-3.5" /> Dismiss
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
