import "server-only";
import { and, count, desc, eq, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import {
  achievements,
  flashcards,
  mistakes,
  notes,
  practiceSessions,
  profiles,
  questionAttempts,
  revisionItems,
  sessions,
  studySessions,
  userSettings,
  users,
} from "@/lib/db/schema";
import { getStreak } from "@/lib/analytics/stats";
import { ACHIEVEMENTS } from "@/lib/achievements";

export async function getProfilePage(userId: string) {
  const db = await getDb();

  const [[profile], [settings], [account]] = await Promise.all([
    db.select().from(profiles).where(eq(profiles.userId, userId)).limit(1),
    db.select().from(userSettings).where(eq(userSettings.userId, userId)).limit(1),
    db
      .select({
        email: users.email,
        role: users.role,
        plan: users.plan,
        createdAt: users.createdAt,
        lastLoginAt: users.lastLoginAt,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1),
  ]);

  const [[attemptRow], [studyRow], [sessionRow], [mistakeRow], [noteRow], [cardRow], streak, activeSessions] =
    await Promise.all([
      db
        .select({
          total: sql<number>`count(*)::int`,
          correct: sql<number>`coalesce(sum(case when ${questionAttempts.isCorrect} then 1 else 0 end), 0)::int`,
        })
        .from(questionAttempts)
        .where(eq(questionAttempts.userId, userId)),
      db
        .select({ minutes: sql<number>`coalesce(sum(${studySessions.minutes}), 0)::int` })
        .from(studySessions)
        .where(eq(studySessions.userId, userId)),
      db
        .select({
          total: sql<number>`count(*)::int`,
          mocks: sql<number>`coalesce(sum(case when ${practiceSessions.mode} = 'mock' then 1 else 0 end), 0)::int`,
        })
        .from(practiceSessions)
        .where(and(eq(practiceSessions.userId, userId), eq(practiceSessions.status, "completed"))),
      db
        .select({
          active: sql<number>`coalesce(sum(case when ${mistakes.status} = 'active' then 1 else 0 end), 0)::int`,
          revised: sql<number>`coalesce(sum(case when ${mistakes.status} = 'revised' then 1 else 0 end), 0)::int`,
        })
        .from(mistakes)
        .where(eq(mistakes.userId, userId)),
      db.select({ value: count() }).from(notes).where(eq(notes.userId, userId)),
      db.select({ value: count() }).from(flashcards).where(eq(flashcards.userId, userId)),
      getStreak(userId),
      db
        .select({ id: sessions.id, userAgent: sessions.userAgent, createdAt: sessions.createdAt, expiresAt: sessions.expiresAt })
        .from(sessions)
        .where(eq(sessions.userId, userId))
        .orderBy(desc(sessions.createdAt))
        .limit(10),
    ]);

  const total = attemptRow?.total ?? 0;
  const correct = attemptRow?.correct ?? 0;

  return {
    profile,
    settings,
    account,
    activeSessions,
    stats: {
      questions: total,
      correct,
      accuracy: total > 0 ? Math.round((correct / total) * 1000) / 10 : 0,
      studyMinutes: studyRow?.minutes ?? 0,
      sessions: sessionRow?.total ?? 0,
      mocks: sessionRow?.mocks ?? 0,
      activeMistakes: mistakeRow?.active ?? 0,
      revisedMistakes: mistakeRow?.revised ?? 0,
      notes: noteRow?.value ?? 0,
      flashcards: cardRow?.value ?? 0,
      streak,
    },
  };
}

/** Raw counters used to decide which achievements are unlocked. */
export async function getAchievementProgress(userId: string): Promise<Record<string, number>> {
  const db = await getDb();

  const [[attempts], [mocks], [revised], [reviews], [noteCount], [studyMinutes], streak] = await Promise.all([
    db.select({ value: count() }).from(questionAttempts).where(eq(questionAttempts.userId, userId)),
    db
      .select({ value: count() })
      .from(practiceSessions)
      .where(and(eq(practiceSessions.userId, userId), eq(practiceSessions.mode, "mock"), eq(practiceSessions.status, "completed"))),
    db
      .select({ value: count() })
      .from(mistakes)
      .where(and(eq(mistakes.userId, userId), eq(mistakes.status, "revised"))),
    db
      .select({ value: sql<number>`coalesce(sum(${revisionItems.repetitions}), 0)::int` })
      .from(revisionItems)
      .where(eq(revisionItems.userId, userId)),
    db.select({ value: count() }).from(notes).where(eq(notes.userId, userId)),
    db
      .select({ value: sql<number>`coalesce(sum(${studySessions.minutes}), 0)::int` })
      .from(studySessions)
      .where(eq(studySessions.userId, userId)),
    getStreak(userId),
  ]);

  const attemptCount = attempts?.value ?? 0;
  const mockCount = mocks?.value ?? 0;

  return {
    "first-question": attemptCount,
    "hundred-questions": attemptCount,
    "five-hundred": attemptCount,
    "first-mock": mockCount,
    "five-mocks": mockCount,
    "week-streak": streak,
    "mistake-fixer": revised?.value ?? 0,
    "revision-habit": reviews?.value ?? 0,
    "note-taker": noteCount?.value ?? 0,
    "deep-work": studyMinutes?.value ?? 0,
  };
}

/**
 * Unlocks any newly earned badges. Safe to call during a render: it performs
 * inserts only and never calls revalidatePath (which Next forbids mid-render).
 */
export async function syncAchievementsForUser(userId: string): Promise<string[]> {
  const db = await getDb();
  const progress = await getAchievementProgress(userId);
  const existing = await db.select({ key: achievements.key }).from(achievements).where(eq(achievements.userId, userId));
  const have = new Set(existing.map((row) => row.key));

  const unlocked: string[] = [];
  for (const definition of ACHIEVEMENTS) {
    if (have.has(definition.key)) continue;
    if ((progress[definition.key] ?? 0) >= definition.target) {
      await db.insert(achievements).values({ userId, key: definition.key }).onConflictDoNothing();
      unlocked.push(definition.key);
    }
  }
  return unlocked;
}

export async function getUnlockedAchievements(userId: string) {
  const db = await getDb();
  const rows = await db
    .select({ key: achievements.key, unlockedAt: achievements.unlockedAt })
    .from(achievements)
    .where(eq(achievements.userId, userId));
  return new Map(rows.map((row) => [row.key, row.unlockedAt]));
}
