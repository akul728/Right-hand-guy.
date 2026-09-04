import "server-only";
import { getCurrentUser } from "@/lib/auth/session";

export type ActionResult<T = undefined> =
  | { ok: true; data: T; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

export function ok<T>(data: T, message?: string): ActionResult<T> {
  return { ok: true, data, message };
}

export function fail(error: string, fieldErrors?: Record<string, string>): ActionResult<never> {
  return { ok: false, error, fieldErrors };
}

/**
 * Wraps a mutation so every action shares the same auth guard and error shape.
 * Ownership is enforced by always scoping queries with the returned userId.
 */
export async function withUser<T>(
  handler: (userId: string) => Promise<ActionResult<T>>,
): Promise<ActionResult<T>> {
  const user = await getCurrentUser();
  if (!user) return fail("You need to be signed in to do that.");
  try {
    return await handler(user.id);
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error && String((error as { digest?: string }).digest).startsWith("NEXT_REDIRECT")) {
      throw error;
    }
    // eslint-disable-next-line no-console
    console.error("[action error]", error);
    return fail(error instanceof Error ? error.message : "Something went wrong. Please try again.");
  }
}

export async function withAdmin<T>(
  handler: (userId: string) => Promise<ActionResult<T>>,
): Promise<ActionResult<T>> {
  const user = await getCurrentUser();
  if (!user) return fail("You need to be signed in to do that.");
  if (user.role !== "admin") return fail("Admin access required.");
  try {
    return await handler(user.id);
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error("[admin action error]", error);
    return fail(error instanceof Error ? error.message : "Something went wrong. Please try again.");
  }
}
