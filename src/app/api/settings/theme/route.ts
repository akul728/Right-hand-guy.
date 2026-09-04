import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { userSettings } from "@/lib/db/schema";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: false }, { status: 401 });

  const body = (await request.json().catch(() => ({}))) as { theme?: string };
  if (!body.theme || !["light", "dark", "system"].includes(body.theme)) {
    return NextResponse.json({ ok: false, error: "Invalid theme" }, { status: 400 });
  }

  const db = await getDb();
  await db
    .update(userSettings)
    .set({ theme: body.theme, updatedAt: new Date() })
    .where(eq(userSettings.userId, user.id));

  return NextResponse.json({ ok: true });
}
