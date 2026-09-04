import "server-only";
import { and, asc, desc, eq, gte, isNull, lte, or, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import {
  chapters,
  exams,
  flashcards,
  notes,
  practiceSessions,
  profiles,
  revisionItems,
  subjects,
  tasks,
} from "@/lib/db/schema";
import {
  getDailySeries,
  getOverviewStats,
  getTodayStats,
  getWeakAreas,
} from "@/lib/analytics/stats";
import { getInsights, getPrimaryRecommendation } from "@/lib/analytics/recommendations";

export async function getDashboardData(userId: string) {
  const db = await getDb();
  const today = new Date().toISOString().slice(0, 10);

  const [
    profileRow,
    todayTasks,
    nextExam,
    recentSessions,
    recentNote,
    dueRevisionCount,
    todayStats,
    overview,
    series,
    weakAreas,
    recommendation,
    insights,
    flashcardsDue,
  ] = await Promise.all([
    db.select().from(profiles).where(eq(profiles.userId, userId)).limit(1),
    db
      .select({
        id: tasks.id,
        title: tasks.title,
        status: tasks.status,
        priority: tasks.priority,
        estimatedMinutes: tasks.estimatedMinutes,
        actionHref: tasks.actionHref,
        dueDate: tasks.dueDate,
        subjectCode: subjects.code,
        subjectName: subjects.name,
        chapterName: chapters.name,
      })
      .from(tasks)
      .leftJoin(subjects, eq(subjects.id, tasks.subjectId))
      .leftJoin(chapters, eq(chapters.id, tasks.chapterId))
      .where(
        and(
          eq(tasks.userId, userId),
          or(lte(tasks.dueDate, today), isNull(tasks.dueDate)),
          or(eq(tasks.status, "pending"), sql`${tasks.dueDate} = ${today}`),
        ),
      )
      .orderBy(
        sql`case ${tasks.status} when 'pending' then 0 else 1 end`,
        sql`case ${tasks.priority} when 'high' then 0 when 'medium' then 1 else 2 end`,
      )
      .limit(6),
    db
      .select()
      .from(exams)
      .where(and(eq(exams.userId, userId), gte(exams.examDate, new Date())))
      .orderBy(asc(exams.examDate))
      .limit(1),
    db
      .select({
        id: practiceSessions.id,
        title: practiceSessions.title,
        mode: practiceSessions.mode,
        status: practiceSessions.status,
        accuracy: practiceSessions.accuracy,
        questionCount: practiceSessions.questionCount,
        startedAt: practiceSessions.startedAt,
        subjectName: subjects.name,
        subjectCode: subjects.code,
        chapterName: chapters.name,
      })
      .from(practiceSessions)
      .leftJoin(subjects, eq(subjects.id, practiceSessions.subjectId))
      .leftJoin(chapters, eq(chapters.id, practiceSessions.chapterId))
      .where(eq(practiceSessions.userId, userId))
      .orderBy(desc(practiceSessions.startedAt))
      .limit(4),
    db
      .select({ id: notes.id, title: notes.title, updatedAt: notes.updatedAt })
      .from(notes)
      .where(eq(notes.userId, userId))
      .orderBy(desc(notes.updatedAt))
      .limit(1),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(revisionItems)
      .where(
        and(
          eq(revisionItems.userId, userId),
          eq(revisionItems.isArchived, false),
          lte(revisionItems.dueAt, new Date()),
        ),
      ),
    getTodayStats(userId),
    getOverviewStats(userId),
    getDailySeries(userId, 14),
    getWeakAreas(userId, 4),
    getPrimaryRecommendation(userId),
    getInsights(userId),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(flashcards)
      .where(and(eq(flashcards.userId, userId), lte(flashcards.dueAt, new Date()))),
  ]);

  const profile = profileRow[0] ?? null;
  const prepDay = profile?.startedPrepOn
    ? Math.max(
        1,
        Math.floor((Date.now() - new Date(profile.startedPrepOn).getTime()) / 86_400_000) + 1,
      )
    : 1;

  return {
    profile,
    prepDay,
    todayTasks,
    nextExam: nextExam[0] ?? null,
    recentSessions,
    recentNote: recentNote[0] ?? null,
    dueRevisionCount: dueRevisionCount[0]?.count ?? 0,
    flashcardsDue: flashcardsDue[0]?.count ?? 0,
    todayStats,
    overview,
    series,
    weakAreas,
    recommendation,
    insights,
  };
}
