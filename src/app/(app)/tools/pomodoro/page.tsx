import type { Metadata } from "next";
import { and, gte, eq, sql } from "drizzle-orm";
import { requireOnboardedUser } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { studySessions } from "@/lib/db/schema";
import { getTaxonomy } from "@/lib/questions/service";
import { PageHeader } from "@/components/layout/page-header";
import { PomodoroTimer } from "@/components/tools/pomodoro-timer";

export const metadata: Metadata = { title: "Pomodoro" };
export const dynamic = "force-dynamic";

export default async function PomodoroPage() {
  const user = await requireOnboardedUser();
  const db = await getDb();
  const start = new Date();
  start.setHours(0, 0, 0, 0);

  const [taxonomy, [row]] = await Promise.all([
    getTaxonomy(),
    db
      .select({ minutes: sql<number>`coalesce(sum(${studySessions.minutes}), 0)::int` })
      .from(studySessions)
      .where(and(eq(studySessions.userId, user.id), gte(studySessions.startedAt, start))),
  ]);

  return (
    <>
      <PageHeader
        eyebrow="Tools"
        title="Pomodoro timer"
        description="Focus in blocks. Completed blocks are logged as study time automatically."
        backHref="/tools"
        backLabel="Tools"
      />
      <PomodoroTimer
        subjects={taxonomy.subjects.map((s) => ({ id: s.id, name: s.name }))}
        todayMinutes={row?.minutes ?? 0}
      />
    </>
  );
}
