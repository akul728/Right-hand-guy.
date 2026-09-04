import { NextResponse } from "next/server";
import { requireUserId } from "@/lib/auth/session";
import { getOverviewStats, getTodayStats, getSubjectPerformance } from "@/lib/analytics/stats";
import { getPrimaryRecommendation } from "@/lib/analytics/recommendations";
import { getMockHistory } from "@/lib/queries/mock";
import { getPracticeHome } from "@/lib/queries/practice";

/**
 * Dev-only: returns the signed-in user's own computed stats, using the exact
 * functions the dashboard/analytics pages call. Used to prove that results are
 * scoped per user rather than shared. Returns 404 outside development.
 */
export async function GET() {
  if (process.env.NODE_ENV !== "development") return new NextResponse("Not found", { status: 404 });

  const userId = await requireUserId();
  const [overview, today, subjects, recommendation, mocks, practice] = await Promise.all([
    getOverviewStats(userId),
    getTodayStats(userId),
    getSubjectPerformance(userId),
    getPrimaryRecommendation(userId),
    getMockHistory(userId, 5),
    getPracticeHome(userId),
  ]);

  return NextResponse.json({
    userId,
    overview,
    today,
    subjects: subjects.map((subject) => ({
      name: subject.name,
      attempts: subject.attempts,
      accuracy: subject.accuracy,
      verdict: subject.verdict,
    })),
    recommendation: { id: recommendation.id, title: recommendation.title },
    mockAttempts: mocks.length,
    practice: {
      attemptCount: practice.attemptCount,
      mistakeCount: practice.mistakeCount,
      bookmarkCount: practice.bookmarkCount,
      recentSessions: practice.recent.length,
    },
  });
}
