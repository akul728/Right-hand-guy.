"use server";

import { revalidatePath } from "next/cache";
import { and, eq, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { formulaReviews } from "@/lib/db/schema";
import { ok, withUser, type ActionResult } from "./utils";

/** Marks a formula as revised — used by the formula sheet "I know this" button. */
export async function markFormulaRevised(formulaId: string): Promise<ActionResult<{ timesRevised: number }>> {
  return withUser<{ timesRevised: number }>(async (userId) => {
    const db = await getDb();
    const [existing] = await db
      .select({ id: formulaReviews.id, timesRevised: formulaReviews.timesRevised })
      .from(formulaReviews)
      .where(and(eq(formulaReviews.userId, userId), eq(formulaReviews.formulaId, formulaId)))
      .limit(1);

    if (existing) {
      await db
        .update(formulaReviews)
        .set({ timesRevised: existing.timesRevised + 1, lastRevisedAt: new Date() })
        .where(eq(formulaReviews.id, existing.id));
      revalidatePath("/learn/formulas");
      return ok({ timesRevised: existing.timesRevised + 1 });
    }

    await db.insert(formulaReviews).values({ userId, formulaId, timesRevised: 1 });
    revalidatePath("/learn/formulas");
    return ok({ timesRevised: 1 });
  });
}
