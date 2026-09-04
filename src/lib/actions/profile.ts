"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import {
  achievements,
  bookmarks,
  exams,
  flashcards,
  habitEntries,
  habits,
  mistakes,
  notes,
  practiceSessions,
  profiles,
  questionAttempts,
  revisionItems,
  sessions,
  studySessions,
  tasks,
  timetableBlocks,
  userSettings,
  users,
} from "@/lib/db/schema";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { destroySession, SESSION_COOKIE } from "@/lib/auth/session";
import { ACHIEVEMENTS } from "@/lib/achievements";
import { fail, ok, withUser, type ActionResult } from "./utils";

/* --------------------------------------------------------------- profile */

const profileSchema = z.object({
  name: z.string().trim().min(2, "Tell us your name").max(80),
  classLevel: z.enum(["11", "12", "dropper"]),
  targetExam: z.enum(["main", "advanced", "both"]),
  examDate: z.string().optional().nullable(),
  prepLevel: z.enum(["starting", "beginner", "intermediate", "advanced"]),
  dailyStudyMinutes: z.coerce.number().int().min(30).max(720),
  targetScore: z.coerce.number().int().min(0).max(360).optional().nullable(),
  targetRank: z.coerce.number().int().min(1).max(1_500_000).optional().nullable(),
  avatarColor: z.string().max(20).default("indigo"),
});

export type ProfileInput = z.input<typeof profileSchema>;

export async function updateProfile(input: ProfileInput): Promise<ActionResult<undefined>> {
  return withUser(async (userId) => {
    const parsed = profileSchema.safeParse(input);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join(".");
        if (key && !fieldErrors[key]) fieldErrors[key] = issue.message;
      }
      return fail("Check the highlighted fields.", fieldErrors);
    }
    const data = parsed.data;

    // A daily target above ten hours is not a goal, it is a burnout plan.
    if (data.dailyStudyMinutes > 600) {
      return fail("Keep the daily target under ten hours — sustainable beats heroic.");
    }

    const db = await getDb();
    await db
      .update(profiles)
      .set({
        name: data.name,
        classLevel: data.classLevel,
        targetExam: data.targetExam,
        examDate: data.examDate || null,
        prepLevel: data.prepLevel,
        dailyStudyMinutes: data.dailyStudyMinutes,
        targetScore: data.targetScore ?? null,
        targetRank: data.targetRank ?? null,
        avatarColor: data.avatarColor,
        updatedAt: new Date(),
      })
      .where(eq(profiles.userId, userId));

    revalidatePath("/profile");
    revalidatePath("/dashboard");
    return ok(undefined, "Profile updated");
  });
}

/* -------------------------------------------------------------- settings */

const settingsSchema = z.object({
  theme: z.enum(["light", "dark", "system"]).optional(),
  accent: z.string().max(20).optional(),
  notificationsEnabled: z.boolean().optional(),
  remindRevision: z.boolean().optional(),
  remindTasks: z.boolean().optional(),
  remindHabits: z.boolean().optional(),
  remindExamCountdown: z.boolean().optional(),
  pomodoroFocusMinutes: z.coerce.number().int().min(5).max(90).optional(),
  pomodoroShortBreak: z.coerce.number().int().min(1).max(30).optional(),
  pomodoroLongBreak: z.coerce.number().int().min(5).max(60).optional(),
  pomodoroCycles: z.coerce.number().int().min(2).max(8).optional(),
  soundEnabled: z.boolean().optional(),
});

export async function updateSettings(input: z.input<typeof settingsSchema>): Promise<ActionResult<undefined>> {
  return withUser(async (userId) => {
    const parsed = settingsSchema.safeParse(input);
    if (!parsed.success) return fail("Those settings look invalid.");

    const db = await getDb();
    const [existing] = await db
      .select({ id: userSettings.id })
      .from(userSettings)
      .where(eq(userSettings.userId, userId))
      .limit(1);

    if (existing) {
      await db
        .update(userSettings)
        .set({ ...parsed.data, updatedAt: new Date() })
        .where(eq(userSettings.userId, userId));
    } else {
      await db.insert(userSettings).values({ userId, ...parsed.data });
    }

    revalidatePath("/settings");
    return ok(undefined, "Settings saved");
  });
}

/* -------------------------------------------------------------- password */

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password"),
    newPassword: z.string().min(8, "Use at least 8 characters").max(200),
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "The two passwords do not match",
    path: ["confirmPassword"],
  });

export async function changePassword(input: z.input<typeof passwordSchema>): Promise<ActionResult<undefined>> {
  return withUser(async (userId) => {
    const parsed = passwordSchema.safeParse(input);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join(".");
        if (key && !fieldErrors[key]) fieldErrors[key] = issue.message;
      }
      return fail("Check the highlighted fields.", fieldErrors);
    }

    const db = await getDb();
    const [user] = await db.select({ passwordHash: users.passwordHash }).from(users).where(eq(users.id, userId)).limit(1);
    if (!user) return fail("Account not found.");

    const valid = await verifyPassword(parsed.data.currentPassword, user.passwordHash);
    if (!valid) return fail("That is not your current password.", { currentPassword: "Incorrect password" });

    const passwordHash = await hashPassword(parsed.data.newPassword);
    await db.update(users).set({ passwordHash, updatedAt: new Date() }).where(eq(users.id, userId));

    // Every other device is signed out; the current session cookie is kept.
    const { cookies } = await import("next/headers");
    const store = await cookies();
    const currentToken = store.get(SESSION_COOKIE)?.value;
    const { hashToken } = await import("@/lib/auth/session");
    const keepHash = currentToken ? hashToken(currentToken) : null;

    const allSessions = await db.select({ id: sessions.id, tokenHash: sessions.tokenHash }).from(sessions).where(eq(sessions.userId, userId));
    for (const row of allSessions) {
      if (keepHash && row.tokenHash === keepHash) continue;
      await db.delete(sessions).where(eq(sessions.id, row.id));
    }

    return ok(undefined, "Password changed — other devices were signed out");
  });
}

export async function signOutEverywhereElse(): Promise<ActionResult<{ removed: number }>> {
  return withUser<{ removed: number }>(async (userId) => {
    const db = await getDb();
    const { cookies } = await import("next/headers");
    const { hashToken } = await import("@/lib/auth/session");
    const store = await cookies();
    const currentToken = store.get(SESSION_COOKIE)?.value;
    const keepHash = currentToken ? hashToken(currentToken) : null;

    const rows = await db.select({ id: sessions.id, tokenHash: sessions.tokenHash }).from(sessions).where(eq(sessions.userId, userId));
    let removed = 0;
    for (const row of rows) {
      if (keepHash && row.tokenHash === keepHash) continue;
      await db.delete(sessions).where(eq(sessions.id, row.id));
      removed += 1;
    }
    return ok({ removed }, removed > 0 ? `${removed} other sessions signed out` : "No other sessions were active");
  });
}

/* ----------------------------------------------------------- data export */

export type ExportBundle = Record<string, unknown>;

/** Full export of everything this account owns — nothing from other users. */
export async function exportMyData(): Promise<ActionResult<ExportBundle>> {
  return withUser<ExportBundle>(async (userId) => {
    const db = await getDb();

    const [profile] = await db.select().from(profiles).where(eq(profiles.userId, userId)).limit(1);
    const [settings] = await db.select().from(userSettings).where(eq(userSettings.userId, userId)).limit(1);
    const [account] = await db
      .select({ email: users.email, role: users.role, plan: users.plan, createdAt: users.createdAt })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    const [
      attempts,
      practice,
      mistakeRows,
      bookmarkRows,
      noteRows,
      cardRows,
      revisionRows,
      taskRows,
      habitRows,
      habitEntryRows,
      studyRows,
      examRows,
      timetableRows,
      achievementRows,
    ] = await Promise.all([
      db.select().from(questionAttempts).where(eq(questionAttempts.userId, userId)),
      db.select().from(practiceSessions).where(eq(practiceSessions.userId, userId)),
      db.select().from(mistakes).where(eq(mistakes.userId, userId)),
      db.select().from(bookmarks).where(eq(bookmarks.userId, userId)),
      db.select().from(notes).where(eq(notes.userId, userId)),
      db.select().from(flashcards).where(eq(flashcards.userId, userId)),
      db.select().from(revisionItems).where(eq(revisionItems.userId, userId)),
      db.select().from(tasks).where(eq(tasks.userId, userId)),
      db.select().from(habits).where(eq(habits.userId, userId)),
      db.select().from(habitEntries).where(eq(habitEntries.userId, userId)),
      db.select().from(studySessions).where(eq(studySessions.userId, userId)),
      db.select().from(exams).where(eq(exams.userId, userId)),
      db.select().from(timetableBlocks).where(eq(timetableBlocks.userId, userId)),
      db.select().from(achievements).where(eq(achievements.userId, userId)),
    ]);

    return ok({
      exportedAt: new Date().toISOString(),
      app: "JEE Study OS",
      account,
      profile,
      settings,
      questionAttempts: attempts,
      practiceSessions: practice,
      mistakes: mistakeRows,
      bookmarks: bookmarkRows,
      notes: noteRows,
      flashcards: cardRows,
      revisionItems: revisionRows,
      tasks: taskRows,
      habits: habitRows,
      habitEntries: habitEntryRows,
      studySessions: studyRows,
      exams: examRows,
      timetableBlocks: timetableRows,
      achievements: achievementRows,
    });
  });
}

/** Wipes practice history but keeps the account and study material. */
export async function resetProgress(confirmation: string): Promise<ActionResult<undefined>> {
  return withUser(async (userId) => {
    if (confirmation !== "RESET") return fail("Type RESET to confirm.");
    const db = await getDb();
    await db.delete(questionAttempts).where(eq(questionAttempts.userId, userId));
    await db.delete(practiceSessions).where(eq(practiceSessions.userId, userId));
    await db.delete(mistakes).where(eq(mistakes.userId, userId));
    await db.delete(studySessions).where(eq(studySessions.userId, userId));
    revalidatePath("/dashboard");
    revalidatePath("/analytics");
    return ok(undefined, "Practice history cleared");
  });
}

export async function deleteAccount(confirmation: string): Promise<ActionResult<undefined>> {
  return withUser(async (userId) => {
    if (confirmation !== "DELETE") return fail("Type DELETE to confirm.");
    const db = await getDb();
    // Every table cascades from users.id.
    await db.delete(users).where(eq(users.id, userId));
    await destroySession();
    return ok(undefined, "Account deleted");
  });
}

/* ---------------------------------------------------------- achievements */

/** Unlocks anything newly earned. Called from the profile page load. */
export async function syncAchievements(): Promise<ActionResult<{ unlocked: string[] }>> {
  return withUser<{ unlocked: string[] }>(async (userId) => {
    const db = await getDb();
    const { getAchievementProgress } = await import("@/lib/queries/profile");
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

    if (unlocked.length > 0) revalidatePath("/profile/achievements");
    return ok({ unlocked });
  });
}
