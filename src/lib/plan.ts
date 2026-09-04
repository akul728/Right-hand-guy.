import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { aiUsage, users } from "@/lib/db/schema";
import { canAccess, type FeatureKey, type Plan } from "@/lib/config";

/**
 * Feature tiers, backed by real stored usage.
 *
 * There are no payments anywhere in this app and every core feature is on the
 * free tier — the tiers exist so metered/expensive capabilities (today: AI
 * requests, question imports) have one enforcement point instead of magic
 * numbers scattered through the code. Raising a user's plan is a database
 * change, nothing more.
 */

export type PlanLimits = {
  /** AI tutor + explain requests allowed per calendar day. */
  aiRequestsPerDay: number;
  /** Rows accepted in a single question import. */
  importRowsPerFile: number;
  /** Questions allowed in one mock paper. */
  mockQuestionsMax: number;
  /** Saved mind maps. */
  mindMapsMax: number;
};

export const PLAN_LIMITS: Record<Plan, PlanLimits> = {
  free: { aiRequestsPerDay: 25, importRowsPerFile: 5000, mockQuestionsMax: 120, mindMapsMax: 25 },
  pro: { aiRequestsPerDay: 250, importRowsPerFile: 20_000, mockQuestionsMax: 180, mindMapsMax: 200 },
  premium: { aiRequestsPerDay: 1000, importRowsPerFile: 50_000, mockQuestionsMax: 360, mindMapsMax: 1000 },
};

export const PLAN_LABEL: Record<Plan, string> = { free: "Free", pro: "Pro", premium: "Premium" };

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function getUserPlan(userId: string): Promise<Plan> {
  const db = await getDb();
  const [row] = await db.select({ plan: users.plan }).from(users).where(eq(users.id, userId)).limit(1);
  const plan = (row?.plan ?? "free") as Plan;
  return plan in PLAN_LIMITS ? plan : "free";
}

export async function getPlanLimits(userId: string): Promise<{ plan: Plan; limits: PlanLimits }> {
  const plan = await getUserPlan(userId);
  return { plan, limits: PLAN_LIMITS[plan] };
}

export async function userCanAccess(userId: string, feature: FeatureKey): Promise<boolean> {
  return canAccess(feature, await getUserPlan(userId));
}

export type AiQuota = { plan: Plan; used: number; limit: number; remaining: number };

export async function getAiQuota(userId: string): Promise<AiQuota> {
  const db = await getDb();
  const plan = await getUserPlan(userId);
  const limit = PLAN_LIMITS[plan].aiRequestsPerDay;

  const [row] = await db
    .select({ requests: aiUsage.requests })
    .from(aiUsage)
    .where(and(eq(aiUsage.userId, userId), eq(aiUsage.usageDate, today())))
    .limit(1);

  const used = row?.requests ?? 0;
  return { plan, used, limit, remaining: Math.max(0, limit - used) };
}

/**
 * Records one AI request against today's counter and reports whether the user
 * was within their allowance. Call this only when a request is actually about
 * to be sent to a provider — offline fallbacks are free and must not be
 * counted.
 */
export async function consumeAiRequest(userId: string): Promise<{ allowed: boolean; quota: AiQuota }> {
  const quota = await getAiQuota(userId);
  if (quota.remaining <= 0) return { allowed: false, quota };

  const db = await getDb();
  await db
    .insert(aiUsage)
    .values({ userId, usageDate: today(), requests: 1 })
    .onConflictDoUpdate({
      target: [aiUsage.userId, aiUsage.usageDate],
      set: { requests: sql`${aiUsage.requests} + 1`, updatedAt: new Date() },
    });

  const used = quota.used + 1;
  return {
    allowed: true,
    quota: { ...quota, used, remaining: Math.max(0, quota.limit - used) },
  };
}
