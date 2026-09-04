import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { profiles, users, userSettings } from "@/lib/db/schema";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";

/**
 * Dev-only: registers a second real account (same hashing + rows as the signup
 * action) so multi-user data isolation can be verified over HTTP.
 * Returns 404 outside development.
 */
export async function GET(request: Request) {
  if (process.env.NODE_ENV !== "development") return new NextResponse("Not found", { status: 404 });

  const url = new URL(request.url);
  const email = (url.searchParams.get("email") ?? "qa-second@jeestudyos.app").toLowerCase();
  const password = url.searchParams.get("password") ?? "QaPassw0rd!23";
  const name = url.searchParams.get("name") ?? "QA Second Student";

  const db = await getDb();
  const [existing] = await db.select({ id: users.id, passwordHash: users.passwordHash }).from(users).where(eq(users.email, email)).limit(1);

  if (existing) {
    // Verify the stored hash really validates, then sign in.
    const valid = await verifyPassword(password, existing.passwordHash);
    if (!valid) return NextResponse.json({ ok: false, error: "Account exists with a different password" }, { status: 409 });
    await createSession(existing.id, "dev-signup");
    return NextResponse.json({ ok: true, created: false, userId: existing.id, email, passwordVerified: true });
  }

  const [user] = await db
    .insert(users)
    .values({ email, passwordHash: await hashPassword(password), role: "student" })
    .returning({ id: users.id });

  await db.insert(profiles).values({
    userId: user.id,
    name,
    onboardingCompleted: true,
    startedPrepOn: new Date().toISOString().slice(0, 10),
  });
  await db.insert(userSettings).values({ userId: user.id });
  await createSession(user.id, "dev-signup");

  return NextResponse.json({ ok: true, created: true, userId: user.id, email });
}
