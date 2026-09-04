import { NextResponse } from "next/server";
import { and, desc, eq, gte, isNull, lte, sql } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { exams, notifications, revisionItems, tasks, userSettings } from "@/lib/db/schema";

export const dynamic = "force-dynamic";

type Reminder = { type: string; title: string; body: string; href: string };

/**
 * Reminders are derived from real state (due revision, overdue tasks, exam
 * countdown) and persisted once per day so read state survives a refresh.
 * Users can switch each category off in Settings.
 */
async function buildReminders(userId: string): Promise<Reminder[]> {
  const db = await getDb();
  const [settings] = await db.select().from(userSettings).where(eq(userSettings.userId, userId)).limit(1);
  if (settings && !settings.notificationsEnabled) return [];

  const reminders: Reminder[] = [];
  const now = new Date();
  const today = now.toISOString().slice(0, 10);

  if (!settings || settings.remindRevision) {
    const [due] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(revisionItems)
      .where(
        and(eq(revisionItems.userId, userId), eq(revisionItems.isArchived, false), lte(revisionItems.dueAt, now)),
      );
    if ((due?.count ?? 0) > 0) {
      reminders.push({
        type: "revision",
        title: `${due.count} revision ${due.count === 1 ? "item" : "items"} due`,
        body: "Spaced repetition works best when you clear the queue on time.",
        href: "/learn/revision",
      });
    }
  }

  if (!settings || settings.remindTasks) {
    const [pending] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(tasks)
      .where(and(eq(tasks.userId, userId), eq(tasks.status, "pending"), sql`${tasks.dueDate} <= ${today}`));
    if ((pending?.count ?? 0) > 0) {
      reminders.push({
        type: "tasks",
        title: `${pending.count} ${pending.count === 1 ? "task is" : "tasks are"} still open today`,
        body: "Finish or reschedule them so tomorrow's plan stays realistic.",
        href: "/planner/tasks",
      });
    }
  }

  if (!settings || settings.remindExamCountdown) {
    const [nextExam] = await db
      .select()
      .from(exams)
      .where(and(eq(exams.userId, userId), gte(exams.examDate, now)))
      .orderBy(exams.examDate)
      .limit(1);
    if (nextExam) {
      const days = Math.ceil((new Date(nextExam.examDate).getTime() - now.getTime()) / 86_400_000);
      if ([1, 3, 7, 14, 30, 60, 100].includes(days)) {
        reminders.push({
          type: "exam",
          title: `${days} ${days === 1 ? "day" : "days"} to ${nextExam.name}`,
          body: "Check your revision queue and plan the remaining weeks.",
          href: "/planner/exams",
        });
      }
    }
  }

  return reminders;
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ notifications: [] }, { status: 401 });

  const db = await getDb();
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const reminders = await buildReminders(user.id);
  for (const reminder of reminders) {
    const existing = await db
      .select({ id: notifications.id })
      .from(notifications)
      .where(
        and(
          eq(notifications.userId, user.id),
          eq(notifications.type, reminder.type),
          gte(notifications.createdAt, startOfDay),
        ),
      )
      .limit(1);
    if (existing.length === 0) {
      await db.insert(notifications).values({
        userId: user.id,
        type: reminder.type,
        title: reminder.title,
        body: reminder.body,
        href: reminder.href,
      });
    }
  }

  const rows = await db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, user.id))
    .orderBy(desc(notifications.createdAt))
    .limit(12);

  return NextResponse.json({ notifications: rows });
}

export async function POST() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: false }, { status: 401 });

  const db = await getDb();
  await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(and(eq(notifications.userId, user.id), isNull(notifications.readAt)));

  return NextResponse.json({ ok: true });
}
