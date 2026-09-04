"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { and, eq, gt, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { habits, passwordResetTokens, profiles, tasks, userSettings, users, exams } from "@/lib/db/schema";
import { hashPassword, passwordIssues, verifyPassword } from "@/lib/auth/password";
import { createSession, destroySession, hashToken, newToken } from "@/lib/auth/session";
import { DEFAULT_HABITS } from "@/lib/db/seed/formulas";
import { sendPasswordResetEmail } from "@/lib/email";

export type ActionState = {
  ok: boolean;
  error?: string;
  message?: string;
  fieldErrors?: Record<string, string>;
  /** Dev-only helper: shown when no email provider is configured. */
  devResetUrl?: string;
};

const emailSchema = z.string().trim().toLowerCase().email("Enter a valid email address");

function fieldErrorsFrom(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === "string" && !out[key]) out[key] = issue.message;
  }
  return out;
}

export async function signUpAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z
    .object({
      name: z.string().trim().min(2, "Tell us your name").max(60),
      email: emailSchema,
      password: z.string().min(8, "Use at least 8 characters"),
    })
    .safeParse({
      name: formData.get("name"),
      email: formData.get("email"),
      password: formData.get("password"),
    });

  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsFrom(parsed.error) };

  const issues = passwordIssues(parsed.data.password);
  if (issues.length) return { ok: false, fieldErrors: { password: `Password needs: ${issues.join(", ")}` } };

  const db = await getDb();
  const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, parsed.data.email)).limit(1);
  if (existing.length) {
    return { ok: false, fieldErrors: { email: "An account with this email already exists" } };
  }

  const adminEmails = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  const [user] = await db
    .insert(users)
    .values({
      email: parsed.data.email,
      passwordHash: await hashPassword(parsed.data.password),
      role: adminEmails.includes(parsed.data.email) ? "admin" : "student",
    })
    .returning({ id: users.id });

  await db.insert(profiles).values({
    userId: user.id,
    name: parsed.data.name,
    startedPrepOn: new Date().toISOString().slice(0, 10),
  });
  await db.insert(userSettings).values({ userId: user.id });

  const ua = (await headers()).get("user-agent");
  await createSession(user.id, ua);
  redirect("/onboarding");
}

export async function signInAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z
    .object({ email: emailSchema, password: z.string().min(1, "Enter your password") })
    .safeParse({ email: formData.get("email"), password: formData.get("password") });

  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsFrom(parsed.error) };

  const db = await getDb();
  const [user] = await db.select().from(users).where(eq(users.email, parsed.data.email)).limit(1);
  if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
    return { ok: false, error: "Incorrect email or password" };
  }
  if (!user.isActive) return { ok: false, error: "This account has been disabled" };

  await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));
  const ua = (await headers()).get("user-agent");
  await createSession(user.id, ua);

  const [profile] = await db
    .select({ onboarded: profiles.onboardingCompleted })
    .from(profiles)
    .where(eq(profiles.userId, user.id))
    .limit(1);

  redirect(profile?.onboarded ? "/dashboard" : "/onboarding");
}

export async function signOutAction() {
  await destroySession();
  redirect("/login");
}

export async function requestPasswordResetAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = emailSchema.safeParse(formData.get("email"));
  if (!parsed.success) return { ok: false, fieldErrors: { email: "Enter a valid email address" } };

  const db = await getDb();
  const [user] = await db.select({ id: users.id }).from(users).where(eq(users.email, parsed.data)).limit(1);

  // Always answer the same way so the form can't be used to enumerate accounts.
  const genericMessage = "If an account exists for that email, a reset link is on its way.";
  if (!user) return { ok: true, message: genericMessage };

  const token = newToken();
  await db.insert(passwordResetTokens).values({
    userId: user.id,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
  });

  const origin = (await headers()).get("origin") ?? process.env.APP_URL ?? "";
  const resetUrl = `${origin}/reset-password?token=${token}`;
  const delivery = await sendPasswordResetEmail(parsed.data, resetUrl);

  return {
    ok: true,
    message: genericMessage,
    devResetUrl: delivery.delivered ? undefined : resetUrl,
  };
}

export async function resetPasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z
    .object({
      token: z.string().min(10, "Reset link is invalid"),
      password: z.string().min(8, "Use at least 8 characters"),
      confirm: z.string(),
    })
    .safeParse({
      token: formData.get("token"),
      password: formData.get("password"),
      confirm: formData.get("confirm"),
    });

  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsFrom(parsed.error) };
  if (parsed.data.password !== parsed.data.confirm) {
    return { ok: false, fieldErrors: { confirm: "Passwords do not match" } };
  }
  const issues = passwordIssues(parsed.data.password);
  if (issues.length) return { ok: false, fieldErrors: { password: `Password needs: ${issues.join(", ")}` } };

  const db = await getDb();
  const [row] = await db
    .select()
    .from(passwordResetTokens)
    .where(
      and(
        eq(passwordResetTokens.tokenHash, hashToken(parsed.data.token)),
        gt(passwordResetTokens.expiresAt, new Date()),
        isNull(passwordResetTokens.usedAt),
      ),
    )
    .limit(1);

  if (!row) return { ok: false, error: "This reset link is invalid or has expired. Request a new one." };

  await db
    .update(users)
    .set({ passwordHash: await hashPassword(parsed.data.password), updatedAt: new Date() })
    .where(eq(users.id, row.userId));
  await db.update(passwordResetTokens).set({ usedAt: new Date() }).where(eq(passwordResetTokens.id, row.id));

  return { ok: true, message: "Password updated. You can sign in now." };
}

const onboardingSchema = z.object({
  name: z.string().trim().min(2, "Tell us your name").max(60),
  classLevel: z.enum(["11", "12", "dropper"]),
  targetExam: z.enum(["main", "advanced", "both"]),
  examDate: z.string().min(4, "Pick your target exam date"),
  prepLevel: z.enum(["starting", "beginner", "intermediate", "advanced"]),
  dailyStudyMinutes: z.coerce.number().int().min(30).max(720),
  targetScore: z.coerce.number().int().min(0).max(360).optional().nullable(),
  targetRank: z.coerce.number().int().min(1).max(1_500_000).optional().nullable(),
  subjects: z.array(z.string()).min(1, "Pick at least one subject"),
});

export async function completeOnboardingAction(input: unknown): Promise<ActionState> {
  const { requireUserId } = await import("@/lib/auth/session");
  const userId = await requireUserId();
  const parsed = onboardingSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsFrom(parsed.error) };

  const db = await getDb();
  const data = parsed.data;

  await db
    .update(profiles)
    .set({
      name: data.name,
      classLevel: data.classLevel,
      targetExam: data.targetExam,
      examDate: data.examDate,
      prepLevel: data.prepLevel,
      dailyStudyMinutes: data.dailyStudyMinutes,
      targetScore: data.targetScore ?? null,
      targetRank: data.targetRank ?? null,
      subjects: data.subjects,
      onboardingCompleted: true,
      updatedAt: new Date(),
    })
    .where(eq(profiles.userId, userId));

  // A fresh account gets the scaffolding it needs to be useful immediately.
  const existingHabits = await db.select({ id: habits.id }).from(habits).where(eq(habits.userId, userId)).limit(1);
  if (existingHabits.length === 0) {
    await db.insert(habits).values(DEFAULT_HABITS.map((h, i) => ({ userId, ...h, sortOrder: i })));
  }

  const existingExams = await db.select({ id: exams.id }).from(exams).where(eq(exams.userId, userId)).limit(1);
  if (existingExams.length === 0) {
    const label = data.targetExam === "advanced" ? "JEE Advanced" : "JEE Main";
    await db.insert(exams).values({
      userId,
      name: label,
      examDate: new Date(`${data.examDate}T09:00:00`),
      isPrimary: true,
      target: data.targetScore ? `${data.targetScore} marks` : data.targetRank ? `Rank ${data.targetRank}` : null,
    });
  }

  const existingTasks = await db.select({ id: tasks.id }).from(tasks).where(eq(tasks.userId, userId)).limit(1);
  if (existingTasks.length === 0) {
    const today = new Date().toISOString().slice(0, 10);
    await db.insert(tasks).values([
      {
        userId,
        title: "Take your first practice session",
        priority: "high",
        dueDate: today,
        estimatedMinutes: 20,
        source: "recommendation",
        actionHref: "/practice/new",
      },
      {
        userId,
        title: "Add your weekly timetable",
        priority: "medium",
        dueDate: today,
        estimatedMinutes: 15,
        source: "recommendation",
        actionHref: "/planner/timetable",
      },
    ]);
  }

  revalidatePath("/dashboard");
  return { ok: true, message: "Setup complete" };
}

/** Used by the dev-only demo login button on the sign-in page. */
export async function demoLoginAction(): Promise<ActionState> {
  const db = await getDb();
  const [user] = await db.select().from(users).where(eq(users.email, "demo@jeestudyos.app")).limit(1);
  if (!user) return { ok: false, error: "Demo account not seeded. Run `npm run db:seed`." };
  await createSession(user.id, "demo");
  redirect("/dashboard");
}

export async function generateGuestIdempotencyKey() {
  return randomUUID();
}
