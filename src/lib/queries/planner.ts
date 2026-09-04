import "server-only";
import { and, asc, count, desc, eq, gte, lte, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import {
  chapters,
  exams,
  habitEntries,
  habits,
  studySessions,
  subjects,
  tasks,
  timetableBlocks,
} from "@/lib/db/schema";

function isoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

export async function getTasks(userId: string, filter: string = "open") {
  const db = await getDb();
  const conditions = [eq(tasks.userId, userId)];
  if (filter === "open") conditions.push(eq(tasks.status, "pending"));
  if (filter === "done") conditions.push(eq(tasks.status, "done"));
  if (filter === "today") {
    conditions.push(eq(tasks.status, "pending"));
    conditions.push(sql`${tasks.dueDate} <= ${isoDate(new Date())}`);
  }

  return db
    .select({
      id: tasks.id,
      title: tasks.title,
      description: tasks.description,
      priority: tasks.priority,
      dueDate: tasks.dueDate,
      estimatedMinutes: tasks.estimatedMinutes,
      status: tasks.status,
      source: tasks.source,
      actionHref: tasks.actionHref,
      completedAt: tasks.completedAt,
      createdAt: tasks.createdAt,
      subjectId: tasks.subjectId,
      chapterId: tasks.chapterId,
      subjectName: subjects.name,
      subjectCode: subjects.code,
      chapterName: chapters.name,
    })
    .from(tasks)
    .leftJoin(subjects, eq(subjects.id, tasks.subjectId))
    .leftJoin(chapters, eq(chapters.id, tasks.chapterId))
    .where(and(...conditions))
    .orderBy(asc(tasks.status), asc(tasks.dueDate), desc(tasks.priority), desc(tasks.createdAt))
    .limit(300);
}

export async function getTaskCounts(userId: string) {
  const db = await getDb();
  const today = isoDate(new Date());
  const [row] = await db
    .select({
      open: sql<number>`sum(case when ${tasks.status} = 'pending' then 1 else 0 end)::int`,
      done: sql<number>`sum(case when ${tasks.status} = 'done' then 1 else 0 end)::int`,
      overdue: sql<number>`sum(case when ${tasks.status} = 'pending' and ${tasks.dueDate} < ${today} then 1 else 0 end)::int`,
      dueToday: sql<number>`sum(case when ${tasks.status} = 'pending' and ${tasks.dueDate} = ${today} then 1 else 0 end)::int`,
      doneToday: sql<number>`sum(case when ${tasks.status} = 'done' and ${tasks.completedAt} >= current_date then 1 else 0 end)::int`,
    })
    .from(tasks)
    .where(eq(tasks.userId, userId));
  return {
    open: row?.open ?? 0,
    done: row?.done ?? 0,
    overdue: row?.overdue ?? 0,
    dueToday: row?.dueToday ?? 0,
    doneToday: row?.doneToday ?? 0,
  };
}

export async function getTimetable(userId: string) {
  const db = await getDb();
  return db
    .select({
      id: timetableBlocks.id,
      dayOfWeek: timetableBlocks.dayOfWeek,
      startMinute: timetableBlocks.startMinute,
      endMinute: timetableBlocks.endMinute,
      kind: timetableBlocks.kind,
      label: timetableBlocks.label,
      task: timetableBlocks.task,
      priority: timetableBlocks.priority,
      subjectId: timetableBlocks.subjectId,
      subjectName: subjects.name,
      subjectCode: subjects.code,
    })
    .from(timetableBlocks)
    .leftJoin(subjects, eq(subjects.id, timetableBlocks.subjectId))
    .where(eq(timetableBlocks.userId, userId))
    .orderBy(asc(timetableBlocks.dayOfWeek), asc(timetableBlocks.startMinute));
}

export async function getHabitBoard(userId: string, days = 28) {
  const db = await getDb();
  const since = new Date();
  since.setDate(since.getDate() - (days - 1));
  since.setHours(0, 0, 0, 0);

  const [habitRows, entries] = await Promise.all([
    db
      .select()
      .from(habits)
      .where(and(eq(habits.userId, userId), eq(habits.isActive, true)))
      .orderBy(asc(habits.sortOrder), asc(habits.name)),
    db
      .select({ habitId: habitEntries.habitId, entryDate: habitEntries.entryDate })
      .from(habitEntries)
      .where(and(eq(habitEntries.userId, userId), gte(habitEntries.entryDate, isoDate(since)))),
  ]);

  const dates: string[] = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    dates.push(isoDate(date));
  }

  const entrySet = new Set(entries.map((entry) => `${entry.habitId}|${entry.entryDate}`));

  return {
    dates,
    habits: habitRows.map((habit) => {
      const completedDates = dates.filter((date) => entrySet.has(`${habit.id}|${date}`));
      const last7 = dates.slice(-7).filter((date) => entrySet.has(`${habit.id}|${date}`)).length;

      // Current streak, counting back from today (or yesterday if today is blank).
      let streak = 0;
      for (let i = dates.length - 1; i >= 0; i -= 1) {
        if (entrySet.has(`${habit.id}|${dates[i]}`)) streak += 1;
        else if (i === dates.length - 1) continue;
        else break;
      }

      return {
        id: habit.id,
        key: habit.key,
        name: habit.name,
        color: habit.color,
        icon: habit.icon,
        targetPerWeek: habit.targetPerWeek,
        completed: new Set(completedDates),
        completedCount: completedDates.length,
        last7,
        streak,
      };
    }),
  };
}

export async function getExams(userId: string) {
  const db = await getDb();
  return db.select().from(exams).where(eq(exams.userId, userId)).orderBy(asc(exams.examDate));
}

export async function getPlannerOverview(userId: string) {
  const db = await getDb();
  const weekStart = new Date();
  weekStart.setDate(weekStart.getDate() - 6);
  weekStart.setHours(0, 0, 0, 0);

  const [[studyRow], [sessionCount], upcomingExams, taskCounts] = await Promise.all([
    db
      .select({ minutes: sql<number>`coalesce(sum(${studySessions.minutes}), 0)::int` })
      .from(studySessions)
      .where(and(eq(studySessions.userId, userId), gte(studySessions.startedAt, weekStart))),
    db
      .select({ value: count() })
      .from(studySessions)
      .where(and(eq(studySessions.userId, userId), gte(studySessions.startedAt, weekStart))),
    db
      .select()
      .from(exams)
      .where(and(eq(exams.userId, userId), gte(exams.examDate, new Date())))
      .orderBy(asc(exams.examDate))
      .limit(3),
    getTaskCounts(userId),
  ]);

  return {
    weekMinutes: studyRow?.minutes ?? 0,
    weekSessions: sessionCount?.value ?? 0,
    upcomingExams,
    taskCounts,
  };
}

export async function getStudyLog(userId: string, days = 14) {
  const db = await getDb();
  const since = new Date();
  since.setDate(since.getDate() - (days - 1));
  since.setHours(0, 0, 0, 0);

  return db
    .select({
      id: studySessions.id,
      type: studySessions.type,
      topic: studySessions.topic,
      minutes: studySessions.minutes,
      note: studySessions.note,
      startedAt: studySessions.startedAt,
      subjectName: subjects.name,
      subjectCode: subjects.code,
    })
    .from(studySessions)
    .leftJoin(subjects, eq(subjects.id, studySessions.subjectId))
    .where(and(eq(studySessions.userId, userId), gte(studySessions.startedAt, since)))
    .orderBy(desc(studySessions.startedAt))
    .limit(100);
}
