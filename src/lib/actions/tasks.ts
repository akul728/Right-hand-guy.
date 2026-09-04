"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { tasks } from "@/lib/db/schema";
import { fail, ok, withUser, type ActionResult } from "./utils";
import { recordHabitFromActivity } from "./habits-internal";

const taskSchema = z.object({
  title: z.string().trim().min(2, "Give the task a title").max(160),
  description: z.string().trim().max(2000).optional().nullable(),
  subjectId: z.string().uuid().optional().nullable(),
  chapterId: z.string().uuid().optional().nullable(),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
  dueDate: z.string().optional().nullable(),
  estimatedMinutes: z.coerce.number().int().min(5).max(600).default(30),
  actionHref: z.string().optional().nullable(),
});

export type TaskInput = z.input<typeof taskSchema>;

export async function createTask(input: TaskInput): Promise<ActionResult<{ id: string }>> {
  return withUser(async (userId) => {
    const parsed = taskSchema.safeParse(input);
    if (!parsed.success) {
      return fail("Please check the task details.", {
        title: parsed.error.issues.find((i) => i.path[0] === "title")?.message ?? "",
      });
    }
    const db = await getDb();
    const [row] = await db
      .insert(tasks)
      .values({
        userId,
        title: parsed.data.title,
        description: parsed.data.description || null,
        subjectId: parsed.data.subjectId || null,
        chapterId: parsed.data.chapterId || null,
        priority: parsed.data.priority,
        dueDate: parsed.data.dueDate || null,
        estimatedMinutes: parsed.data.estimatedMinutes,
        actionHref: parsed.data.actionHref || null,
      })
      .returning({ id: tasks.id });

    revalidatePath("/planner/tasks");
    revalidatePath("/dashboard");
    return ok({ id: row.id }, "Task added");
  });
}

export async function updateTask(id: string, input: Partial<TaskInput>): Promise<ActionResult<undefined>> {
  return withUser(async (userId) => {
    const db = await getDb();
    const patch: Record<string, unknown> = { updatedAt: new Date() };
    if (input.title !== undefined) patch.title = String(input.title).trim();
    if (input.description !== undefined) patch.description = input.description || null;
    if (input.priority !== undefined) patch.priority = input.priority;
    if (input.dueDate !== undefined) patch.dueDate = input.dueDate || null;
    if (input.estimatedMinutes !== undefined) patch.estimatedMinutes = Number(input.estimatedMinutes);
    if (input.subjectId !== undefined) patch.subjectId = input.subjectId || null;
    if (input.chapterId !== undefined) patch.chapterId = input.chapterId || null;

    await db.update(tasks).set(patch).where(and(eq(tasks.id, id), eq(tasks.userId, userId)));
    revalidatePath("/planner/tasks");
    revalidatePath("/dashboard");
    return ok(undefined, "Task updated");
  });
}

export async function toggleTask(id: string, done: boolean): Promise<ActionResult<undefined>> {
  return withUser(async (userId) => {
    const db = await getDb();
    const result = await db
      .update(tasks)
      .set({
        status: done ? "done" : "pending",
        completedAt: done ? new Date() : null,
        updatedAt: new Date(),
      })
      .where(and(eq(tasks.id, id), eq(tasks.userId, userId)))
      .returning({ id: tasks.id });

    if (result.length === 0) return fail("Task not found.");
    if (done) await recordHabitFromActivity(userId, "studied");

    revalidatePath("/planner/tasks");
    revalidatePath("/dashboard");
    return ok(undefined);
  });
}

export async function deleteTask(id: string): Promise<ActionResult<undefined>> {
  return withUser(async (userId) => {
    const db = await getDb();
    await db.delete(tasks).where(and(eq(tasks.id, id), eq(tasks.userId, userId)));
    revalidatePath("/planner/tasks");
    revalidatePath("/dashboard");
    return ok(undefined, "Task deleted");
  });
}
