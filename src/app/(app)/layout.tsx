import { redirect } from "next/navigation";
import { and, asc, eq, gte } from "drizzle-orm";
import { Sidebar } from "@/components/layout/sidebar";
import { MobileNav } from "@/components/layout/mobile-nav";
import { Topbar } from "@/components/layout/topbar";
import { getCurrentProfile } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { exams } from "@/lib/db/schema";
import { getStreak } from "@/lib/analytics/stats";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const data = await getCurrentProfile();
  if (!data) redirect("/login");
  if (!data.profile?.onboardingCompleted) redirect("/onboarding");

  const db = await getDb();
  const [nextExam] = await db
    .select({ name: exams.name, examDate: exams.examDate })
    .from(exams)
    .where(and(eq(exams.userId, data.user.id), gte(exams.examDate, new Date())))
    .orderBy(asc(exams.examDate))
    .limit(1);

  const streak = await getStreak(data.user.id);
  const daysLeft = nextExam
    ? Math.max(0, Math.ceil((new Date(nextExam.examDate).getTime() - Date.now()) / 86_400_000))
    : null;

  return (
    <div className="min-h-screen bg-bg">
      <Sidebar examLabel={nextExam?.name} daysLeft={daysLeft} />
      <div className="md:pl-[76px] lg:pl-[252px]">
        <Topbar
          name={data.profile?.name ?? data.user.name}
          email={data.user.email}
          role={data.user.role}
          streak={streak}
        />
        <main id="main" className="mx-auto w-full max-w-[1400px] px-4 pb-28 pt-5 sm:px-6 md:pb-10 lg:px-8">
          {children}
        </main>
      </div>
      <MobileNav />
    </div>
  );
}
