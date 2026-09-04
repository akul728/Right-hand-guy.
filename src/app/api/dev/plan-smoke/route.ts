import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { aiUsage } from "@/lib/db/schema";
import { requireUserId } from "@/lib/auth/session";
import { consumeAiRequest, getAiQuota, getPlanLimits } from "@/lib/plan";

/**
 * Dev-only: exercises the feature-tier quota against the real ai_usage table —
 * counts up, proves the limit blocks, then resets today's counter so the QA run
 * does not leave the account throttled. Returns 404 outside development.
 */
export async function GET() {
  if (process.env.NODE_ENV !== "development") return new NextResponse("Not found", { status: 404 });

  const userId = await requireUserId();
  const { plan, limits } = await getPlanLimits(userId);
  const start = await getAiQuota(userId);

  const firstThree = [];
  for (let i = 0; i < 3; i += 1) {
    const result = await consumeAiRequest(userId);
    firstThree.push({ allowed: result.allowed, used: result.quota.used, remaining: result.quota.remaining });
  }

  // Burn the rest of today's allowance and confirm the next call is refused.
  let calls = 3;
  let lastAllowed = true;
  while (lastAllowed && calls < limits.aiRequestsPerDay + 2) {
    const result = await consumeAiRequest(userId);
    lastAllowed = result.allowed;
    calls += 1;
  }

  const exhausted = await getAiQuota(userId);
  const blockedAt = calls;

  // Reset so this harness has no lasting effect.
  const db = await getDb();
  await db
    .delete(aiUsage)
    .where(and(eq(aiUsage.userId, userId), eq(aiUsage.usageDate, new Date().toISOString().slice(0, 10))));
  const afterReset = await getAiQuota(userId);

  return NextResponse.json({
    plan,
    dailyLimit: limits.aiRequestsPerDay,
    start,
    firstThree,
    blockedAtCallNumber: blockedAt,
    exhausted,
    afterReset,
    verdict:
      exhausted.remaining === 0 && blockedAt === limits.aiRequestsPerDay + 1
        ? "quota enforced exactly at the plan limit"
        : "unexpected — check enforcement",
  });
}
