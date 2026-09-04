import "server-only";
import { and, asc, eq, lte, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { mistakes, revisionItems, tasks } from "@/lib/db/schema";
import {
  getChapterPerformance,
  getDifficultyBreakdown,
  getMistakeBreakdown,
  getOverviewStats,
  getSubjectPerformance,
  getTodayStats,
  type ChapterPerformance,
} from "./stats";
import { MISTAKE_TYPES } from "@/lib/config";

export type Recommendation = {
  id: string;
  title: string;
  reason: string;
  actionLabel: string;
  href: string;
  tone: "brand" | "warning" | "info" | "success";
};

const chapterPracticeHref = (chapter: ChapterPerformance, count = 10, difficulty = "medium") =>
  `/practice/new?chapter=${chapter.chapterId}&count=${count}&difficulty=${difficulty}`;

/**
 * "What should I do right now?" — one primary action, chosen from real data in
 * a deliberate priority order: overdue revision → due tasks → repeated
 * mistakes → weakest chapter → keep momentum.
 */
export async function getPrimaryRecommendation(userId: string): Promise<Recommendation> {
  const db = await getDb();
  const now = new Date();
  const today = now.toISOString().slice(0, 10);

  const [overdueRevision] = await db
    .select({ id: revisionItems.id, title: revisionItems.title, dueAt: revisionItems.dueAt })
    .from(revisionItems)
    .where(and(eq(revisionItems.userId, userId), eq(revisionItems.isArchived, false), lte(revisionItems.dueAt, now)))
    .orderBy(asc(revisionItems.dueAt))
    .limit(1);

  const [dueTaskRow] = await db
    .select({ id: tasks.id, title: tasks.title, href: tasks.actionHref })
    .from(tasks)
    .where(and(eq(tasks.userId, userId), eq(tasks.status, "pending"), sql`${tasks.dueDate} <= ${today}`))
    .orderBy(sql`case ${tasks.priority} when 'high' then 0 when 'medium' then 1 else 2 end`, asc(tasks.dueDate))
    .limit(1);

  const [mistakeCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(mistakes)
    .where(and(eq(mistakes.userId, userId), eq(mistakes.status, "active")));

  const overview = await getOverviewStats(userId);
  const chaptersPerf = await getChapterPerformance(userId);
  const weakest = chaptersPerf
    .filter((c) => c.attempts >= 4)
    .sort((a, b) => a.accuracy - b.accuracy)[0];

  if (overview.totalQuestions === 0) {
    return {
      id: "first-session",
      title: "Take your first practice session",
      reason: "Your dashboard and analytics come alive once you attempt a few questions.",
      actionLabel: "Start a 10-question session",
      href: "/practice/new?count=10",
      tone: "brand",
    };
  }

  if (overdueRevision) {
    return {
      id: `revision-${overdueRevision.id}`,
      title: `Revise ${overdueRevision.title}`,
      reason: "This revision item is due — spaced repetition works best when you don't skip the due date.",
      actionLabel: "Open revision",
      href: "/learn/revision",
      tone: "warning",
    };
  }

  if ((mistakeCount?.count ?? 0) >= 5) {
    return {
      id: "mistake-drill",
      title: `Clear ${mistakeCount.count} questions from your mistake book`,
      reason: "Re-attempting mistakes is the fastest accuracy gain available to you right now.",
      actionLabel: "Practice my mistakes",
      href: "/practice/new?mode=mistake&count=10",
      tone: "warning",
    };
  }

  if (dueTaskRow) {
    return {
      id: `task-${dueTaskRow.id}`,
      title: dueTaskRow.title,
      reason: "It's on today's plan and still pending.",
      actionLabel: "Start this task",
      href: dueTaskRow.href ?? "/planner/tasks",
      tone: "brand",
    };
  }

  if (weakest && weakest.accuracy < 70) {
    return {
      id: `weak-${weakest.chapterId}`,
      title: `${weakest.attempts >= 10 ? 15 : 10} medium questions from ${weakest.chapterName}`,
      reason: `Your accuracy there is ${weakest.accuracy}% across ${weakest.attempts} attempts — the weakest chapter you've practised.`,
      actionLabel: "Start session",
      href: chapterPracticeHref(weakest, weakest.attempts >= 10 ? 15 : 10),
      tone: "warning",
    };
  }

  const today_ = await getTodayStats(userId);
  if (today_.questionsSolved < 15) {
    return {
      id: "daily-target",
      title: `Solve ${15 - today_.questionsSolved} more questions today`,
      reason: "You're on track — a short mixed set keeps your streak and recall sharp.",
      actionLabel: "Start mixed practice",
      href: "/practice/new?count=15",
      tone: "success",
    };
  }

  return {
    id: "mock",
    title: "Attempt a timed mock test",
    reason: "Your daily practice is done. Test-day stamina is the next thing to train.",
    actionLabel: "Build a mock test",
    href: "/practice/mock",
    tone: "info",
  };
}

/** Supporting insights list — every line is backed by stored attempts. */
export async function getInsights(userId: string): Promise<Recommendation[]> {
  const [overview, subjectsPerf, chaptersPerf, mistakeRows, difficulty] = await Promise.all([
    getOverviewStats(userId),
    getSubjectPerformance(userId),
    getChapterPerformance(userId),
    getMistakeBreakdown(userId),
    getDifficultyBreakdown(userId),
  ]);

  const out: Recommendation[] = [];
  if (overview.totalQuestions < 10) return out;

  const rated = subjectsPerf.filter((s) => s.attempts >= 8);
  if (rated.length >= 2) {
    const best = [...rated].sort((a, b) => b.accuracy - a.accuracy)[0];
    const worst = [...rated].sort((a, b) => a.accuracy - b.accuracy)[0];
    if (best.subjectId !== worst.subjectId) {
      out.push({
        id: "subject-spread",
        title: `${best.name} is your strongest subject (${best.accuracy}%)`,
        reason: `${worst.name} sits at ${worst.accuracy}% across ${worst.attempts} attempts. Shifting one session a day there closes the gap fastest.`,
        actionLabel: `Practise ${worst.name}`,
        href: `/practice/new?subject=${worst.code}&count=15`,
        tone: "info",
      });
    }
  }

  const slowSubject = rated.find((s) => s.avgTimeSeconds > 150 && s.accuracy >= 70);
  if (slowSubject) {
    out.push({
      id: "speed",
      title: `Accurate but slow in ${slowSubject.name}`,
      reason: `You average ${Math.round(slowSubject.avgTimeSeconds)}s per question there with ${slowSubject.accuracy}% accuracy. Timed drills will convert that accuracy into marks.`,
      actionLabel: "Run a timed drill",
      href: `/practice/new?subject=${slowSubject.code}&count=10&mode=timed&minutes=15`,
      tone: "warning",
    });
  }

  const topMistake = mistakeRows[0];
  if (topMistake && topMistake.count >= 3) {
    const label = MISTAKE_TYPES.find((m) => m.value === topMistake.type)?.label ?? topMistake.type;
    out.push({
      id: "mistake-type",
      title: `${label} errors are your most common mistake`,
      reason: `${topMistake.count} of your incorrect attempts are tagged ${label.toLowerCase()}. Review those questions before adding new topics.`,
      actionLabel: "Open mistake book",
      href: `/practice/mistakes?type=${topMistake.type}`,
      tone: "warning",
    });
  }

  const mediumBand = difficulty.find((d) => d.difficulty === "medium");
  if (mediumBand && mediumBand.attempts >= 10 && mediumBand.accuracy < 65) {
    out.push({
      id: "medium-band",
      title: `Medium questions are leaking marks (${mediumBand.accuracy}%)`,
      reason: "Most of the paper sits in this band, so it is where accuracy work pays back the most.",
      actionLabel: "Drill medium questions",
      href: "/practice/new?difficulty=medium&count=15",
      tone: "brand",
    });
  }

  const stale = chaptersPerf
    .filter((c) => c.lastPracticedAt && Date.now() - new Date(c.lastPracticedAt).getTime() > 12 * 86_400_000)
    .slice(0, 1)[0];
  if (stale) {
    out.push({
      id: "stale-chapter",
      title: `${stale.chapterName} hasn't been touched in a while`,
      reason: `Last practised ${new Date(stale.lastPracticedAt!).toLocaleDateString()}. A short revision set will stop the decay.`,
      actionLabel: "Revise it",
      href: chapterPracticeHref(stale, 10),
      tone: "info",
    });
  }

  return out.slice(0, 4);
}
