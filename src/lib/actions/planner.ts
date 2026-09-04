"use server";

import { revalidatePath } from "next/cache";
import { and, eq, gte, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { exams, habitEntries, habits, studySessions, timetableBlocks } from "@/lib/db/schema";
import { fail, ok, withUser, type ActionResult } from "./utils";

/* ------------------------------------------------------------- timetable */

const blockSchema = z.object({
  id: z.string().uuid().optional(),
  dayOfWeek: z.coerce.number().int().min(0).max(6),
  startMinute: z.coerce.number().int().min(0).max(1439),
  endMinute: z.coerce.number().int().min(1).max(1440),
  kind: z.enum(["study", "school", "coaching", "sleep", "break", "other"]).default("study"),
  label: z.string().trim().max(120).optional().nullable(),
  subjectId: z.string().uuid().optional().nullable(),
  task: z.string().trim().max(200).optional().nullable(),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
});

export type TimetableBlockInput = z.input<typeof blockSchema>;

export async function saveTimetableBlock(input: TimetableBlockInput): Promise<ActionResult<{ id: string }>> {
  return withUser<{ id: string }>(async (userId) => {
    const parsed = blockSchema.safeParse(input);
    if (!parsed.success) return fail("Check the block details.");
    const data = parsed.data;
    if (data.endMinute <= data.startMinute) return fail("The block has to end after it starts.");

    const db = await getDb();

    // Overlap check keeps the timetable physically possible.
    const clashes = await db
      .select({ id: timetableBlocks.id, label: timetableBlocks.label })
      .from(timetableBlocks)
      .where(
        and(
          eq(timetableBlocks.userId, userId),
          eq(timetableBlocks.dayOfWeek, data.dayOfWeek),
          sql`${timetableBlocks.startMinute} < ${data.endMinute} and ${timetableBlocks.endMinute} > ${data.startMinute}`,
          data.id ? sql`${timetableBlocks.id} <> ${data.id}` : sql`true`,
        ),
      );
    if (clashes.length > 0) return fail("That overlaps an existing block on the same day.");

    if (data.id) {
      const [row] = await db
        .update(timetableBlocks)
        .set({
          dayOfWeek: data.dayOfWeek,
          startMinute: data.startMinute,
          endMinute: data.endMinute,
          kind: data.kind,
          label: data.label ?? null,
          subjectId: data.subjectId || null,
          task: data.task ?? null,
          priority: data.priority,
        })
        .where(and(eq(timetableBlocks.id, data.id), eq(timetableBlocks.userId, userId)))
        .returning({ id: timetableBlocks.id });
      if (!row) return fail("Block not found.");
      revalidatePath("/planner/timetable");
      return ok({ id: row.id }, "Block updated");
    }

    const [row] = await db
      .insert(timetableBlocks)
      .values({
        userId,
        dayOfWeek: data.dayOfWeek,
        startMinute: data.startMinute,
        endMinute: data.endMinute,
        kind: data.kind,
        label: data.label ?? null,
        subjectId: data.subjectId || null,
        task: data.task ?? null,
        priority: data.priority,
      })
      .returning({ id: timetableBlocks.id });

    revalidatePath("/planner/timetable");
    revalidatePath("/dashboard");
    return ok({ id: row.id }, "Block added");
  });
}

export async function deleteTimetableBlock(id: string): Promise<ActionResult<undefined>> {
  return withUser(async (userId) => {
    const db = await getDb();
    await db.delete(timetableBlocks).where(and(eq(timetableBlocks.id, id), eq(timetableBlocks.userId, userId)));
    revalidatePath("/planner/timetable");
    return ok(undefined, "Block removed");
  });
}

export async function copyDayToWeek(dayOfWeek: number): Promise<ActionResult<{ copied: number }>> {
  return withUser<{ copied: number }>(async (userId) => {
    const db = await getDb();
    const source = await db
      .select()
      .from(timetableBlocks)
      .where(and(eq(timetableBlocks.userId, userId), eq(timetableBlocks.dayOfWeek, dayOfWeek)));
    if (source.length === 0) return fail("That day has no blocks to copy.");

    // Weekdays only — weekends usually look different, and silently overwriting
    // them would be surprising.
    const targets = [0, 1, 2, 3, 4].filter((day) => day !== dayOfWeek);
    await db
      .delete(timetableBlocks)
      .where(
        and(eq(timetableBlocks.userId, userId), sql`${timetableBlocks.dayOfWeek} = any(${sql.raw(`array[${targets.join(",")}]`)})`),
      );

    const rows = targets.flatMap((day) =>
      source.map((block) => ({
        userId,
        dayOfWeek: day,
        startMinute: block.startMinute,
        endMinute: block.endMinute,
        kind: block.kind,
        label: block.label,
        subjectId: block.subjectId,
        task: block.task,
        priority: block.priority,
      })),
    );
    if (rows.length > 0) await db.insert(timetableBlocks).values(rows);

    revalidatePath("/planner/timetable");
    return ok({ copied: rows.length }, `Copied to ${targets.length} weekdays`);
  });
}

/* ---------------------------------------------------------------- habits */

const habitSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1, "Name the habit").max(60),
  key: z.string().trim().max(40).optional(),
  targetPerWeek: z.coerce.number().int().min(1).max(7).default(5),
  color: z.string().max(20).default("indigo"),
  icon: z.string().max(30).default("check"),
});

export async function saveHabit(input: z.input<typeof habitSchema>): Promise<ActionResult<{ id: string }>> {
  return withUser<{ id: string }>(async (userId) => {
    const parsed = habitSchema.safeParse(input);
    if (!parsed.success) return fail("Check the habit details.");
    const data = parsed.data;
    const db = await getDb();

    if (data.id) {
      const [row] = await db
        .update(habits)
        .set({ name: data.name, targetPerWeek: data.targetPerWeek, color: data.color, icon: data.icon })
        .where(and(eq(habits.id, data.id), eq(habits.userId, userId)))
        .returning({ id: habits.id });
      if (!row) return fail("Habit not found.");
      revalidatePath("/planner/habits");
      return ok({ id: row.id }, "Habit updated");
    }

    const key =
      data.key ||
      data.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 40) ||
      `habit-${Date.now()}`;

    const existing = await db
      .select({ id: habits.id })
      .from(habits)
      .where(and(eq(habits.userId, userId), eq(habits.key, key)))
      .limit(1);
    if (existing.length > 0) return fail("You already track a habit with that name.");

    const [row] = await db
      .insert(habits)
      .values({ userId, key, name: data.name, targetPerWeek: data.targetPerWeek, color: data.color, icon: data.icon })
      .returning({ id: habits.id });

    revalidatePath("/planner/habits");
    return ok({ id: row.id }, "Habit added");
  });
}

export async function deleteHabit(id: string): Promise<ActionResult<undefined>> {
  return withUser(async (userId) => {
    const db = await getDb();
    await db.delete(habits).where(and(eq(habits.id, id), eq(habits.userId, userId)));
    revalidatePath("/planner/habits");
    return ok(undefined, "Habit removed");
  });
}

export async function toggleHabitEntry(habitId: string, date: string): Promise<ActionResult<{ completed: boolean }>> {
  return withUser<{ completed: boolean }>(async (userId) => {
    const db = await getDb();
    const [habit] = await db
      .select({ id: habits.id })
      .from(habits)
      .where(and(eq(habits.id, habitId), eq(habits.userId, userId)))
      .limit(1);
    if (!habit) return fail("Habit not found.");

    const day = /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : new Date().toISOString().slice(0, 10);
    if (day > new Date().toISOString().slice(0, 10)) return fail("You cannot tick a habit in the future.");

    const [existing] = await db
      .select({ id: habitEntries.id, completed: habitEntries.completed })
      .from(habitEntries)
      .where(and(eq(habitEntries.habitId, habitId), eq(habitEntries.entryDate, day)))
      .limit(1);

    if (existing) {
      await db.delete(habitEntries).where(eq(habitEntries.id, existing.id));
      revalidatePath("/planner/habits");
      return ok({ completed: false });
    }

    await db.insert(habitEntries).values({ userId, habitId, entryDate: day, completed: true });
    revalidatePath("/planner/habits");
    revalidatePath("/dashboard");
    return ok({ completed: true });
  });
}

/* ----------------------------------------------------------------- exams */

const examSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1, "Name the exam").max(80),
  examDate: z.string().min(4, "Pick a date"),
  target: z.string().trim().max(120).optional().nullable(),
  isPrimary: z.boolean().default(false),
  color: z.string().max(20).default("indigo"),
});

export async function saveExam(input: z.input<typeof examSchema>): Promise<ActionResult<{ id: string }>> {
  return withUser<{ id: string }>(async (userId) => {
    const parsed = examSchema.safeParse(input);
    if (!parsed.success) return fail("Check the exam details.");
    const data = parsed.data;
    const date = new Date(data.examDate);
    if (Number.isNaN(date.getTime())) return fail("That date is not valid.");

    const db = await getDb();
    if (data.isPrimary) {
      await db.update(exams).set({ isPrimary: false }).where(eq(exams.userId, userId));
    }

    if (data.id) {
      const [row] = await db
        .update(exams)
        .set({ name: data.name, examDate: date, target: data.target ?? null, isPrimary: data.isPrimary, color: data.color })
        .where(and(eq(exams.id, data.id), eq(exams.userId, userId)))
        .returning({ id: exams.id });
      if (!row) return fail("Exam not found.");
      revalidatePath("/planner/exams");
      return ok({ id: row.id }, "Exam updated");
    }

    const [row] = await db
      .insert(exams)
      .values({
        userId,
        name: data.name,
        examDate: date,
        target: data.target ?? null,
        isPrimary: data.isPrimary,
        color: data.color,
      })
      .returning({ id: exams.id });

    revalidatePath("/planner/exams");
    revalidatePath("/dashboard");
    return ok({ id: row.id }, "Exam added");
  });
}

export async function deleteExam(id: string): Promise<ActionResult<undefined>> {
  return withUser(async (userId) => {
    const db = await getDb();
    await db.delete(exams).where(and(eq(exams.id, id), eq(exams.userId, userId)));
    revalidatePath("/planner/exams");
    return ok(undefined, "Exam removed");
  });
}

/* -------------------------------------------------------- study sessions */

const studySchema = z.object({
  type: z.enum(["pomodoro", "stopwatch", "practice", "mock", "revision", "manual"]).default("manual"),
  subjectId: z.string().uuid().optional().nullable(),
  topic: z.string().trim().max(160).optional().nullable(),
  minutes: z.coerce.number().int().min(1).max(720),
  note: z.string().trim().max(500).optional().nullable(),
  startedAt: z.string().optional().nullable(),
});

export async function logStudySession(input: z.input<typeof studySchema>): Promise<ActionResult<{ id: string; minutes: number }>> {
  return withUser<{ id: string; minutes: number }>(async (userId) => {
    const parsed = studySchema.safeParse(input);
    if (!parsed.success) return fail("Check the session details.");
    const data = parsed.data;

    const endedAt = new Date();
    const startedAt = data.startedAt ? new Date(data.startedAt) : new Date(endedAt.getTime() - data.minutes * 60_000);

    const db = await getDb();
    const [row] = await db
      .insert(studySessions)
      .values({
        userId,
        type: data.type,
        subjectId: data.subjectId || null,
        topic: data.topic ?? null,
        minutes: data.minutes,
        note: data.note ?? null,
        startedAt,
        endedAt,
      })
      .returning({ id: studySessions.id });

    // Auto-tick the matching habit if the student tracks one.
    const [habit] = await db
      .select({ id: habits.id })
      .from(habits)
      .where(and(eq(habits.userId, userId), eq(habits.key, data.type === "pomodoro" ? "focus" : "study")))
      .limit(1);
    if (habit) {
      await db
        .insert(habitEntries)
        .values({ userId, habitId: habit.id, entryDate: new Date().toISOString().slice(0, 10), completed: true })
        .onConflictDoNothing();
    }

    revalidatePath("/dashboard");
    revalidatePath("/analytics/study");
    revalidatePath("/tools/pomodoro");
    return ok({ id: row.id, minutes: data.minutes }, `Logged ${data.minutes} minutes`);
  });
}

/** Study minutes logged today — used by the timers to show progress. */
export async function getTodayStudyMinutes(): Promise<ActionResult<{ minutes: number }>> {
  return withUser<{ minutes: number }>(async (userId) => {
    const db = await getDb();
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const [row] = await db
      .select({ minutes: sql<number>`coalesce(sum(${studySessions.minutes}), 0)::int` })
      .from(studySessions)
      .where(and(eq(studySessions.userId, userId), gte(studySessions.startedAt, start)));
    return ok({ minutes: row?.minutes ?? 0 });
  });
}

/* ------------------------------------------------------------ study plan */

const planTaskSchema = z.object({
  title: z.string().min(1).max(200),
  kind: z.string().max(20),
  minutes: z.coerce.number().int().min(0).max(600),
  href: z.string().max(300),
  date: z.string().min(8).max(10),
});

/** Turns a generated plan into real, checkable tasks. */
export async function addPlanToTasks(
  items: z.input<typeof planTaskSchema>[],
): Promise<ActionResult<{ created: number }>> {
  return withUser<{ created: number }>(async (userId) => {
    const parsed = z.array(planTaskSchema).max(80).safeParse(items);
    if (!parsed.success) return fail("That plan could not be converted into tasks.");
    if (parsed.data.length === 0) return fail("Nothing to add.");

    const db = await getDb();
    const { tasks } = await import("@/lib/db/schema");
    await db.insert(tasks).values(
      parsed.data.map((item) => ({
        userId,
        title: item.title,
        priority: item.kind === "mock" ? "high" : "medium",
        dueDate: item.date,
        estimatedMinutes: Math.max(5, item.minutes),
        source: "plan",
        actionHref: item.href,
      })),
    );

    revalidatePath("/planner/tasks");
    revalidatePath("/dashboard");
    return ok({ created: parsed.data.length }, `${parsed.data.length} tasks added to your to-do list`);
  });
}
