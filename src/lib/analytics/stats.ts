import "server-only";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import {
  chapters,
  habitEntries,
  mistakes,
  practiceSessions,
  questionAttempts,
  questions,
  studySessions,
  subjects,
  tasks,
} from "@/lib/db/schema";

/**
 * Every number in the product comes from this module, and every number here is
 * derived from stored user rows — never from demo constants.
 */

export const MIN_SAMPLE_FOR_VERDICT = 8;

export type Verdict = "strong" | "average" | "weak" | "insufficient";

export function verdictFor(accuracy: number, attempts: number): Verdict {
  if (attempts < MIN_SAMPLE_FOR_VERDICT) return "insufficient";
  if (accuracy >= 78) return "strong";
  if (accuracy >= 60) return "average";
  return "weak";
}

export const verdictLabel: Record<Verdict, string> = {
  strong: "Strong",
  average: "Average",
  weak: "Needs work",
  insufficient: "Not enough data",
};

function startOfDay(date = new Date()) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function isoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

export type TodayStats = {
  questionsSolved: number;
  correct: number;
  accuracy: number;
  studyMinutes: number;
  tasksCompleted: number;
  tasksTotal: number;
  streak: number;
};

export async function getTodayStats(userId: string): Promise<TodayStats> {
  const db = await getDb();
  const dayStart = startOfDay();

  const [attemptRow] = await db
    .select({
      total: sql<number>`count(*)::int`,
      correct: sql<number>`sum(case when ${questionAttempts.isCorrect} then 1 else 0 end)::int`,
    })
    .from(questionAttempts)
    .where(and(eq(questionAttempts.userId, userId), gte(questionAttempts.attemptedAt, dayStart)));

  const [studyRow] = await db
    .select({ minutes: sql<number>`coalesce(sum(${studySessions.minutes}), 0)::int` })
    .from(studySessions)
    .where(and(eq(studySessions.userId, userId), gte(studySessions.startedAt, dayStart)));

  const [taskRow] = await db
    .select({
      total: sql<number>`count(*)::int`,
      done: sql<number>`sum(case when ${tasks.status} = 'done' then 1 else 0 end)::int`,
    })
    .from(tasks)
    .where(and(eq(tasks.userId, userId), sql`${tasks.dueDate} = ${isoDate(new Date())}`));

  const total = attemptRow?.total ?? 0;
  const correct = attemptRow?.correct ?? 0;

  return {
    questionsSolved: total,
    correct,
    accuracy: total > 0 ? Math.round((correct / total) * 1000) / 10 : 0,
    studyMinutes: studyRow?.minutes ?? 0,
    tasksCompleted: taskRow?.done ?? 0,
    tasksTotal: taskRow?.total ?? 0,
    streak: await getStreak(userId),
  };
}

/** Consecutive days (ending today or yesterday) with any study activity. */
export async function getStreak(userId: string): Promise<number> {
  const db = await getDb();
  const since = new Date(Date.now() - 120 * 86_400_000);

  const rows = await db.execute<{ day: string }>(sql`
    select distinct to_char(day, 'YYYY-MM-DD') as day from (
      select date_trunc('day', ${questionAttempts.attemptedAt}) as day
        from ${questionAttempts}
       where ${questionAttempts.userId} = ${userId} and ${questionAttempts.attemptedAt} >= ${since}
      union
      select date_trunc('day', ${studySessions.startedAt}) as day
        from ${studySessions}
       where ${studySessions.userId} = ${userId} and ${studySessions.startedAt} >= ${since}
      union
      select date_trunc('day', ${tasks.completedAt}) as day
        from ${tasks}
       where ${tasks.userId} = ${userId} and ${tasks.completedAt} >= ${since}
      union
      select date_trunc('day', ${habitEntries.createdAt}) as day
        from ${habitEntries}
       where ${habitEntries.userId} = ${userId} and ${habitEntries.createdAt} >= ${since}
    ) as activity
    order by day desc
  `);

  const days = new Set((Array.isArray(rows) ? rows : (rows as { rows: { day: string }[] }).rows).map((r) => r.day));
  if (days.size === 0) return 0;

  const today = startOfDay();
  const yesterday = new Date(today.getTime() - 86_400_000);
  let cursor = days.has(isoDate(today)) ? today : days.has(isoDate(yesterday)) ? yesterday : null;
  if (!cursor) return 0;

  let streak = 0;
  while (days.has(isoDate(cursor))) {
    streak += 1;
    cursor = new Date(cursor.getTime() - 86_400_000);
  }
  return streak;
}

export type OverviewStats = {
  totalQuestions: number;
  totalCorrect: number;
  accuracy: number;
  studyMinutes: number;
  sessions: number;
  mockAttempts: number;
  avgTimeSeconds: number;
  activeMistakes: number;
  hasData: boolean;
};

export async function getOverviewStats(userId: string): Promise<OverviewStats> {
  const db = await getDb();

  const [attemptRow] = await db
    .select({
      total: sql<number>`count(*)::int`,
      correct: sql<number>`sum(case when ${questionAttempts.isCorrect} then 1 else 0 end)::int`,
      avgTime: sql<number>`coalesce(avg(${questionAttempts.timeTakenSeconds}), 0)::float`,
    })
    .from(questionAttempts)
    .where(eq(questionAttempts.userId, userId));

  const [studyRow] = await db
    .select({ minutes: sql<number>`coalesce(sum(${studySessions.minutes}), 0)::int` })
    .from(studySessions)
    .where(eq(studySessions.userId, userId));

  const [sessionRow] = await db
    .select({
      total: sql<number>`count(*)::int`,
      mocks: sql<number>`sum(case when ${practiceSessions.mode} = 'mock' then 1 else 0 end)::int`,
    })
    .from(practiceSessions)
    .where(and(eq(practiceSessions.userId, userId), eq(practiceSessions.status, "completed")));

  const [mistakeRow] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(mistakes)
    .where(and(eq(mistakes.userId, userId), eq(mistakes.status, "active")));

  const total = attemptRow?.total ?? 0;
  const correct = attemptRow?.correct ?? 0;

  return {
    totalQuestions: total,
    totalCorrect: correct,
    accuracy: total > 0 ? Math.round((correct / total) * 1000) / 10 : 0,
    studyMinutes: studyRow?.minutes ?? 0,
    sessions: sessionRow?.total ?? 0,
    mockAttempts: sessionRow?.mocks ?? 0,
    avgTimeSeconds: Math.round(attemptRow?.avgTime ?? 0),
    activeMistakes: mistakeRow?.total ?? 0,
    hasData: total > 0 || (studyRow?.minutes ?? 0) > 0,
  };
}

export type DailyPoint = {
  date: string;
  label: string;
  questions: number;
  accuracy: number | null;
  studyMinutes: number;
};

export async function getDailySeries(userId: string, days = 14): Promise<DailyPoint[]> {
  const db = await getDb();
  const since = startOfDay(new Date(Date.now() - (days - 1) * 86_400_000));

  const attemptRows = await db
    .select({
      day: sql<string>`to_char(date_trunc('day', ${questionAttempts.attemptedAt}), 'YYYY-MM-DD')`,
      total: sql<number>`count(*)::int`,
      correct: sql<number>`sum(case when ${questionAttempts.isCorrect} then 1 else 0 end)::int`,
    })
    .from(questionAttempts)
    .where(and(eq(questionAttempts.userId, userId), gte(questionAttempts.attemptedAt, since)))
    .groupBy(sql`date_trunc('day', ${questionAttempts.attemptedAt})`);

  const studyRows = await db
    .select({
      day: sql<string>`to_char(date_trunc('day', ${studySessions.startedAt}), 'YYYY-MM-DD')`,
      minutes: sql<number>`coalesce(sum(${studySessions.minutes}), 0)::int`,
    })
    .from(studySessions)
    .where(and(eq(studySessions.userId, userId), gte(studySessions.startedAt, since)))
    .groupBy(sql`date_trunc('day', ${studySessions.startedAt})`);

  const attemptMap = new Map(attemptRows.map((r) => [r.day, r]));
  const studyMap = new Map(studyRows.map((r) => [r.day, r.minutes]));

  const series: DailyPoint[] = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const date = startOfDay(new Date(Date.now() - i * 86_400_000));
    const key = isoDate(date);
    const attempts = attemptMap.get(key);
    series.push({
      date: key,
      label: date.toLocaleDateString(undefined, { day: "numeric", month: "short" }),
      questions: attempts?.total ?? 0,
      accuracy: attempts && attempts.total > 0 ? Math.round((attempts.correct / attempts.total) * 100) : null,
      studyMinutes: studyMap.get(key) ?? 0,
    });
  }
  return series;
}

export type SubjectPerformance = {
  subjectId: string;
  code: string;
  name: string;
  attempts: number;
  correct: number;
  accuracy: number;
  avgTimeSeconds: number;
  verdict: Verdict;
  trend: number | null;
};

export async function getSubjectPerformance(userId: string): Promise<SubjectPerformance[]> {
  const db = await getDb();

  const rows = await db
    .select({
      subjectId: subjects.id,
      code: subjects.code,
      name: subjects.name,
      attempts: sql<number>`count(${questionAttempts.id})::int`,
      correct: sql<number>`coalesce(sum(case when ${questionAttempts.isCorrect} then 1 else 0 end), 0)::int`,
      avgTime: sql<number>`coalesce(avg(${questionAttempts.timeTakenSeconds}), 0)::float`,
      recentAttempts: sql<number>`coalesce(sum(case when ${questionAttempts.attemptedAt} >= now() - interval '7 days' then 1 else 0 end), 0)::int`,
      recentCorrect: sql<number>`coalesce(sum(case when ${questionAttempts.attemptedAt} >= now() - interval '7 days' and ${questionAttempts.isCorrect} then 1 else 0 end), 0)::int`,
    })
    .from(subjects)
    .leftJoin(questions, eq(questions.subjectId, subjects.id))
    .leftJoin(
      questionAttempts,
      and(eq(questionAttempts.questionId, questions.id), eq(questionAttempts.userId, userId)),
    )
    .groupBy(subjects.id, subjects.code, subjects.name, subjects.sortOrder)
    .orderBy(subjects.sortOrder);

  return rows.map((row) => {
    const accuracy = row.attempts > 0 ? Math.round((row.correct / row.attempts) * 1000) / 10 : 0;
    const recentAccuracy = row.recentAttempts > 0 ? (row.recentCorrect / row.recentAttempts) * 100 : null;
    return {
      subjectId: row.subjectId,
      code: row.code,
      name: row.name,
      attempts: row.attempts,
      correct: row.correct,
      accuracy,
      avgTimeSeconds: Math.round(row.avgTime),
      verdict: verdictFor(accuracy, row.attempts),
      trend: recentAccuracy != null && row.attempts >= MIN_SAMPLE_FOR_VERDICT
        ? Math.round((recentAccuracy - accuracy) * 10) / 10
        : null,
    };
  });
}

export type ChapterPerformance = {
  chapterId: string;
  chapterName: string;
  subjectCode: string;
  subjectName: string;
  attempts: number;
  correct: number;
  accuracy: number;
  avgTimeSeconds: number;
  lastPracticedAt: string | null;
  verdict: Verdict;
};

export async function getChapterPerformance(userId: string, limit?: number): Promise<ChapterPerformance[]> {
  const db = await getDb();

  const rows = await db
    .select({
      chapterId: chapters.id,
      chapterName: chapters.name,
      subjectCode: subjects.code,
      subjectName: subjects.name,
      attempts: sql<number>`count(${questionAttempts.id})::int`,
      correct: sql<number>`coalesce(sum(case when ${questionAttempts.isCorrect} then 1 else 0 end), 0)::int`,
      avgTime: sql<number>`coalesce(avg(${questionAttempts.timeTakenSeconds}), 0)::float`,
      lastAt: sql<string | null>`max(${questionAttempts.attemptedAt})`,
    })
    .from(questionAttempts)
    .innerJoin(questions, eq(questions.id, questionAttempts.questionId))
    .innerJoin(chapters, eq(chapters.id, questions.chapterId))
    .innerJoin(subjects, eq(subjects.id, chapters.subjectId))
    .where(eq(questionAttempts.userId, userId))
    .groupBy(chapters.id, chapters.name, subjects.code, subjects.name)
    .orderBy(desc(sql`count(${questionAttempts.id})`));

  const mapped = rows.map((row) => {
    const accuracy = row.attempts > 0 ? Math.round((row.correct / row.attempts) * 1000) / 10 : 0;
    return {
      chapterId: row.chapterId,
      chapterName: row.chapterName,
      subjectCode: row.subjectCode,
      subjectName: row.subjectName,
      attempts: row.attempts,
      correct: row.correct,
      accuracy,
      avgTimeSeconds: Math.round(row.avgTime),
      lastPracticedAt: row.lastAt ? new Date(row.lastAt).toISOString() : null,
      verdict: verdictFor(accuracy, row.attempts),
    };
  });

  return limit ? mapped.slice(0, limit) : mapped;
}

/** Chapters ranked by "needs attention" — weighted by weakness and volume. */
export async function getWeakAreas(userId: string, limit = 4): Promise<ChapterPerformance[]> {
  const chaptersPerf = await getChapterPerformance(userId);
  return chaptersPerf
    .filter((c) => c.attempts >= 4 && c.accuracy < 75)
    .sort((a, b) => a.accuracy - b.accuracy || b.attempts - a.attempts)
    .slice(0, limit);
}

export type MistakeBreakdown = { type: string; count: number };

export async function getMistakeBreakdown(userId: string): Promise<MistakeBreakdown[]> {
  const db = await getDb();
  const rows = await db
    .select({
      type: sql<string>`coalesce(${questionAttempts.mistakeType}, 'other')`,
      count: sql<number>`count(*)::int`,
    })
    .from(questionAttempts)
    .where(and(eq(questionAttempts.userId, userId), eq(questionAttempts.isCorrect, false)))
    .groupBy(sql`coalesce(${questionAttempts.mistakeType}, 'other')`)
    .orderBy(desc(sql`count(*)`));
  return rows;
}

export type DifficultyBreakdown = { difficulty: string; attempts: number; accuracy: number };

export async function getDifficultyBreakdown(userId: string): Promise<DifficultyBreakdown[]> {
  const db = await getDb();
  const rows = await db
    .select({
      difficulty: questions.difficulty,
      attempts: sql<number>`count(*)::int`,
      correct: sql<number>`sum(case when ${questionAttempts.isCorrect} then 1 else 0 end)::int`,
    })
    .from(questionAttempts)
    .innerJoin(questions, eq(questions.id, questionAttempts.questionId))
    .where(eq(questionAttempts.userId, userId))
    .groupBy(questions.difficulty);

  const order = ["easy", "medium", "hard"];
  return rows
    .map((r) => ({
      difficulty: r.difficulty,
      attempts: r.attempts,
      accuracy: r.attempts > 0 ? Math.round((r.correct / r.attempts) * 1000) / 10 : 0,
    }))
    .sort((a, b) => order.indexOf(a.difficulty) - order.indexOf(b.difficulty));
}

export async function getStudyTimeBySubject(userId: string, days = 30) {
  const db = await getDb();
  const since = startOfDay(new Date(Date.now() - (days - 1) * 86_400_000));
  const rows = await db
    .select({
      subject: sql<string>`coalesce(${subjects.name}, 'Unassigned')`,
      code: sql<string>`coalesce(${subjects.code}, 'default')`,
      minutes: sql<number>`coalesce(sum(${studySessions.minutes}), 0)::int`,
    })
    .from(studySessions)
    .leftJoin(subjects, eq(subjects.id, studySessions.subjectId))
    .where(and(eq(studySessions.userId, userId), gte(studySessions.startedAt, since)))
    .groupBy(subjects.name, subjects.code)
    .orderBy(desc(sql`coalesce(sum(${studySessions.minutes}), 0)`));
  return rows;
}
