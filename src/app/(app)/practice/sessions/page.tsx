import Link from "next/link";
import type { Metadata } from "next";
import { and, desc, eq } from "drizzle-orm";
import { ArrowRight, History, Play } from "lucide-react";
import { requireOnboardedUser } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { practiceSessions } from "@/lib/db/schema";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import { SessionRowActions } from "@/components/practice/session-row-actions";
import { formatSeconds, relativeTime } from "@/lib/utils/format";

export const metadata: Metadata = { title: "Session history" };
export const dynamic = "force-dynamic";

const modeLabels: Record<string, string> = {
  practice: "Practice",
  timed: "Timed",
  test: "Test",
  quiz: "Quiz",
  mistake: "Mistakes",
  mock: "Mock",
  pyq: "PYQ",
};

export default async function SessionsPage() {
  const user = await requireOnboardedUser();
  const db = await getDb();

  const sessions = await db
    .select()
    .from(practiceSessions)
    .where(eq(practiceSessions.userId, user.id))
    .orderBy(desc(practiceSessions.startedAt))
    .limit(60);

  const inProgress = sessions.filter((s) => s.status === "in_progress");
  const completed = sessions.filter((s) => s.status === "completed");

  return (
    <>
      <PageHeader
        eyebrow="Practice"
        title="Session history"
        description="Everything you have attempted, with the numbers that came out of it."
        backHref="/practice"
        backLabel="Practice"
        actions={
          <Link href="/practice/new" className={buttonStyles({ variant: "primary" })}>
            <Play className="h-4 w-4" /> New session
          </Link>
        }
      />

      {inProgress.length > 0 ? (
        <section className="mb-6">
          <h2 className="mb-2 text-sm font-semibold text-fg">In progress</h2>
          <Card className="overflow-hidden">
            <ul>
              {inProgress.map((session) => (
                <li key={session.id} className="flex items-center justify-between gap-3 border-b border-line p-4 last:border-0">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{session.title}</p>
                    <p className="text-xs text-fg-muted">
                      {modeLabels[session.mode] ?? session.mode} · {session.questionCount} questions · started{" "}
                      {relativeTime(session.startedAt)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Link href={`/practice/session/${session.id}`} className={buttonStyles({ variant: "primary", size: "sm" })}>
                      Resume <ArrowRight className="h-4 w-4" />
                    </Link>
                    <SessionRowActions sessionId={session.id} />
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </section>
      ) : null}

      {completed.length === 0 && inProgress.length === 0 ? (
        <EmptyState
          icon={History}
          title="No sessions yet"
          description="Once you complete a practice session it will be listed here with its full breakdown."
          actionLabel="Start your first session"
          actionHref="/practice/new"
        />
      ) : (
        <Card className="overflow-hidden">
          <table className="w-full text-sm">
            <thead className="border-b border-line bg-surface-2 text-left text-xs uppercase tracking-wide text-fg-subtle">
              <tr>
                <th className="p-3 font-semibold">Session</th>
                <th className="hidden p-3 font-semibold sm:table-cell">Mode</th>
                <th className="p-3 text-right font-semibold">Score</th>
                <th className="p-3 text-right font-semibold">Accuracy</th>
                <th className="hidden p-3 text-right font-semibold md:table-cell">Time</th>
                <th className="hidden p-3 text-right font-semibold lg:table-cell">When</th>
              </tr>
            </thead>
            <tbody>
              {completed.map((session) => {
                const accuracy = Math.round(Number(session.accuracy ?? 0));
                return (
                  <tr key={session.id} className="border-b border-line last:border-0 hover:bg-surface-2">
                    <td className="p-3">
                      <Link href={`/practice/session/${session.id}/results`} className="font-medium text-fg hover:text-brand">
                        {session.title}
                      </Link>
                      <p className="text-xs text-fg-muted sm:hidden">{modeLabels[session.mode] ?? session.mode}</p>
                    </td>
                    <td className="hidden p-3 sm:table-cell">
                      <Badge tone="neutral">{modeLabels[session.mode] ?? session.mode}</Badge>
                    </td>
                    <td className="p-3 text-right tabular-nums">
                      {session.correct}/{session.questionCount}
                    </td>
                    <td className="p-3 text-right">
                      <Badge tone={accuracy >= 75 ? "success" : accuracy >= 50 ? "warning" : "danger"}>{accuracy}%</Badge>
                    </td>
                    <td className="hidden p-3 text-right tabular-nums text-fg-muted md:table-cell">
                      {formatSeconds(session.durationSeconds)}
                    </td>
                    <td className="hidden p-3 text-right text-fg-muted lg:table-cell">
                      {session.completedAt ? relativeTime(session.completedAt) : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}
