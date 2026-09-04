import "server-only";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { habitEntries, habits } from "@/lib/db/schema";

/**
 * Habits are auto-ticked by real activity (solving questions, finishing a
 * revision, completing a test) so the tracker reflects what actually happened
 * rather than what the student remembered to tap.
 */
export async function recordHabitFromActivity(userId: string, key: string) {
  const db = await getDb();
  const [habit] = await db
    .select({ id: habits.id })
    .from(habits)
    .where(and(eq(habits.userId, userId), eq(habits.key, key)))
    .limit(1);
  if (!habit) return;

  await db
    .insert(habitEntries)
    .values({
      userId,
      habitId: habit.id,
      entryDate: new Date().toISOString().slice(0, 10),
      completed: true,
    })
    .onConflictDoNothing();
}
