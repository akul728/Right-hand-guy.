import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { LoginForm } from "@/components/auth/login-form";
import { getDb } from "@/lib/db";
import { users } from "@/lib/db/schema";

export const metadata: Metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

export default async function LoginPage() {
  // Only advertise the demo account when it actually exists.
  const db = await getDb();
  const [demo] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, "demo@jeestudyos.app"))
    .limit(1);

  return <LoginForm showDemo={Boolean(demo)} />;
}
