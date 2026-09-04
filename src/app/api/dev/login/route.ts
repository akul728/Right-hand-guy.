import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { createSession } from "@/lib/auth/session";

/**
 * Development-only helper used for local QA of authenticated flows.
 * Returns 404 in any non-development environment.
 */
export async function GET(request: Request) {
  if (process.env.NODE_ENV !== "development") {
    return new NextResponse("Not found", { status: 404 });
  }

  const email = new URL(request.url).searchParams.get("email") ?? "demo@jeestudyos.app";
  const db = await getDb();
  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (!user) return NextResponse.json({ ok: false, error: "No such user" }, { status: 404 });

  await createSession(user.id, "dev-login");
  return NextResponse.json({ ok: true, email });
}
