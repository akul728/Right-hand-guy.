import "server-only";
import { and, eq, gte } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { exams, timetableBlocks } from "@/lib/db/schema";
import { getChapterPerformance, getWeakAreas, MIN_SAMPLE_FOR_VERDICT } from "@/lib/analytics/stats";
import { getRevisionQueue } from "@/lib/queries/learn";

export type PlanTask = {
  title: string;
  kind: "practice" | "revision" | "mock" | "learn" | "rest";
  minutes: number;
  href: string;
  subject?: string | null;
  reason: string;
};

export type PlanDay = {
  date: string;
  label: string;
  availableMinutes: number;
  tasks: PlanTask[];
};

export type StudyPlan = {
  horizonDays: number;
  generatedBy: "local" | "ai";
  summary: string;
  daysToExam: number | null;
  examName: string | null;
  days: PlanDay[];
};

const DAY_LABEL = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/**
 * Builds a plan from what the app actually knows: the student's timetable
 * (how much time exists), their weakest chapters by real accuracy, what is due
 * for revision, and how far away the exam is. No invented data.
 */
export async function buildStudyPlan(userId: string, horizonDays = 7): Promise<StudyPlan> {
  const db = await getDb();

  const [blocks, upcomingExams, weakAreas, chapterPerf, revision] = await Promise.all([
    db.select().from(timetableBlocks).where(eq(timetableBlocks.userId, userId)),
    db
      .select()
      .from(exams)
      .where(and(eq(exams.userId, userId), gte(exams.examDate, new Date())))
      .limit(5),
    getWeakAreas(userId, 8),
    getChapterPerformance(userId),
    getRevisionQueue(userId),
  ]);

  const primaryExam =
    upcomingExams.find((exam) => exam.isPrimary) ??
    [...upcomingExams].sort((a, b) => new Date(a.examDate).getTime() - new Date(b.examDate).getTime())[0] ??
    null;
  const daysToExam = primaryExam
    ? Math.ceil((new Date(primaryExam.examDate).getTime() - Date.now()) / 86_400_000)
    : null;

  // Minutes of study/coaching time per weekday from the timetable, with a
  // sensible default when the timetable is empty.
  const minutesByDay = new Map<number, number>();
  for (const block of blocks) {
    if (block.kind !== "study" && block.kind !== "coaching") continue;
    minutesByDay.set(block.dayOfWeek, (minutesByDay.get(block.dayOfWeek) ?? 0) + (block.endMinute - block.startMinute));
  }
  const hasTimetable = minutesByDay.size > 0;

  const untouched = chapterPerf.filter((chapter) => chapter.attempts === 0);
  const shaky = weakAreas.filter((chapter) => chapter.attempts >= MIN_SAMPLE_FOR_VERDICT);
  const thin = weakAreas.filter((chapter) => chapter.attempts < MIN_SAMPLE_FOR_VERDICT);

  const days: PlanDay[] = [];
  let weakIndex = 0;
  let freshIndex = 0;

  for (let i = 0; i < horizonDays; i += 1) {
    const date = new Date();
    date.setDate(date.getDate() + i);
    const iso = date.toISOString().slice(0, 10);
    const weekdayIndex = (date.getDay() + 6) % 7;
    const available = hasTimetable ? (minutesByDay.get(weekdayIndex) ?? 0) : 120;

    const tasks: PlanTask[] = [];

    if (available === 0) {
      tasks.push({
        title: "Rest day — no study blocks scheduled",
        kind: "rest",
        minutes: 0,
        href: "/planner/timetable",
        reason: "Your timetable has no study time on this day. Rest days are part of the plan.",
      });
      days.push({ date: iso, label: DAY_LABEL[date.getDay()], availableMinutes: 0, tasks });
      continue;
    }

    let remaining = available;

    // 1. Revision first — it is the cheapest way to keep what you have.
    const dueToday = revision.due.length + revision.upcoming.filter((item) => item.dueAt.toString().slice(0, 10) === iso).length;
    if (dueToday > 0 || i % 3 === 0) {
      const minutes = Math.min(remaining, 25);
      tasks.push({
        title: dueToday > 0 ? `Clear ${Math.min(dueToday, 8)} revision items` : "Spaced revision block",
        kind: "revision",
        minutes,
        href: "/learn/revision",
        reason: dueToday > 0 ? `${dueToday} items are due around this date.` : "Keeps older chapters from decaying.",
      });
      remaining -= minutes;
    }

    // 2. Weakest chapter, with an honest reason.
    const weak = shaky[weakIndex % Math.max(1, shaky.length)];
    if (weak && remaining >= 30) {
      const minutes = Math.min(remaining, 45);
      tasks.push({
        title: `${weak.chapterName} — 15 questions`,
        kind: "practice",
        minutes,
        href: `/practice/new?chapter=${weak.chapterId}&count=15`,
        subject: weak.subjectName,
        reason: `${Math.round(weak.accuracy)}% accuracy across ${weak.attempts} attempts.`,
      });
      remaining -= minutes;
      weakIndex += 1;
    }

    // 3. New ground, so the plan is not only remedial.
    const fresh = untouched[freshIndex % Math.max(1, untouched.length)];
    if (fresh && remaining >= 30) {
      const minutes = Math.min(remaining, 40);
      tasks.push({
        title: `Start ${fresh.chapterName}`,
        kind: "learn",
        minutes,
        href: `/practice/new?chapter=${fresh.chapterId}&count=10&difficulty=easy`,
        subject: fresh.subjectName,
        reason: "You have not attempted a single question from this chapter yet.",
      });
      remaining -= minutes;
      freshIndex += 1;
    }

    // 4. A mock roughly once a week, on the day with the most time.
    const isMockDay = i > 0 && i % 7 === 6;
    if (isMockDay && available >= 90) {
      tasks.push({
        title: "Full mock test",
        kind: "mock",
        minutes: Math.min(remaining, 180),
        href: "/practice/mock",
        reason: "Weekly full-length paper — the only reliable test of exam stamina.",
      });
      remaining = 0;
    }

    // 5. Anything left goes to mixed practice.
    if (remaining >= 20) {
      tasks.push({
        title: "Mixed practice set",
        kind: "practice",
        minutes: remaining,
        href: "/practice/new?count=15",
        reason: "Fills the remaining scheduled study time.",
      });
    }

    days.push({ date: iso, label: DAY_LABEL[date.getDay()], availableMinutes: available, tasks });
  }

  const totalMinutes = days.reduce((sum, day) => sum + day.tasks.reduce((s, task) => s + task.minutes, 0), 0);
  const summaryParts: string[] = [];
  summaryParts.push(`${Math.round(totalMinutes / 60)} hours of study across ${horizonDays} days`);
  if (shaky.length > 0) summaryParts.push(`${shaky.length} weak ${shaky.length === 1 ? "chapter" : "chapters"} targeted`);
  if (untouched.length > 0) summaryParts.push(`${untouched.length} untouched chapters queued`);
  if (thin.length > 0) summaryParts.push(`${thin.length} chapters need more attempts before judging them`);
  if (!hasTimetable) summaryParts.push("assuming 2 hours a day until you fill in your timetable");

  return {
    horizonDays,
    generatedBy: "local",
    summary: summaryParts.join(" · "),
    daysToExam,
    examName: primaryExam?.name ?? null,
    days,
  };
}
