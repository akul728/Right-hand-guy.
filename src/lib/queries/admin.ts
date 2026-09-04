import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import {
  chapters,
  importBatches,
  questionAttempts,
  questionReports,
  questions,
  subjects,
  users,
} from "@/lib/db/schema";

export async function getAdminOverview() {
  const db = await getDb();

  const [[bank], [reportRow], [userRow], [attemptRow]] = await Promise.all([
    db
      .select({
        total: sql<number>`count(*)::int`,
        active: sql<number>`coalesce(sum(case when ${questions.isActive} then 1 else 0 end), 0)::int`,
        demo: sql<number>`coalesce(sum(case when ${questions.sourceType} = 'demo' then 1 else 0 end), 0)::int`,
        imported: sql<number>`coalesce(sum(case when ${questions.sourceType} = 'imported' then 1 else 0 end), 0)::int`,
        pyq: sql<number>`coalesce(sum(case when ${questions.year} is not null then 1 else 0 end), 0)::int`,
      })
      .from(questions),
    db
      .select({ open: sql<number>`coalesce(sum(case when ${questionReports.status} = 'open' then 1 else 0 end), 0)::int` })
      .from(questionReports),
    db
      .select({
        total: sql<number>`count(*)::int`,
        admins: sql<number>`coalesce(sum(case when ${users.role} = 'admin' then 1 else 0 end), 0)::int`,
      })
      .from(users),
    db.select({ total: sql<number>`count(*)::int` }).from(questionAttempts),
  ]);

  const bySubject = await db
    .select({
      code: subjects.code,
      name: subjects.name,
      total: sql<number>`count(${questions.id})::int`,
      active: sql<number>`coalesce(sum(case when ${questions.isActive} then 1 else 0 end), 0)::int`,
    })
    .from(subjects)
    .leftJoin(questions, eq(questions.subjectId, subjects.id))
    .groupBy(subjects.code, subjects.name, subjects.sortOrder)
    .orderBy(subjects.sortOrder);

  const batches = await db.select().from(importBatches).orderBy(desc(importBatches.createdAt)).limit(8);

  const reports = await db
    .select({
      id: questionReports.id,
      reason: questionReports.reason,
      details: questionReports.details,
      status: questionReports.status,
      createdAt: questionReports.createdAt,
      questionId: questionReports.questionId,
      questionText: questions.questionText,
      subjectName: subjects.name,
    })
    .from(questionReports)
    .innerJoin(questions, eq(questions.id, questionReports.questionId))
    .leftJoin(subjects, eq(subjects.id, questions.subjectId))
    .where(eq(questionReports.status, "open"))
    .orderBy(desc(questionReports.createdAt))
    .limit(25);

  return {
    bank: bank ?? { total: 0, active: 0, demo: 0, imported: 0, pyq: 0 },
    openReports: reportRow?.open ?? 0,
    users: userRow ?? { total: 0, admins: 0 },
    attempts: attemptRow?.total ?? 0,
    bySubject,
    batches,
    reports,
  };
}

export async function getAdminQuestions(params: {
  search?: string;
  subject?: string;
  status?: string;
  page?: number;
  pageSize?: number;
}) {
  const db = await getDb();
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(10, params.pageSize ?? 25));

  const conditions = [];
  if (params.search) conditions.push(sql`${questions.questionText} ilike ${`%${params.search}%`}`);
  if (params.subject && params.subject !== "all") conditions.push(eq(subjects.code, params.subject));
  if (params.status === "active") conditions.push(eq(questions.isActive, true));
  if (params.status === "hidden") conditions.push(eq(questions.isActive, false));
  const where = conditions.length > 0 ? and(...conditions) : undefined;

  const [rows, [countRow]] = await Promise.all([
    db
      .select({
        id: questions.id,
        questionText: questions.questionText,
        correctAnswer: questions.correctAnswer,
        solution: questions.solution,
        difficulty: questions.difficulty,
        questionType: questions.questionType,
        sourceType: questions.sourceType,
        source: questions.source,
        year: questions.year,
        isActive: questions.isActive,
        createdAt: questions.createdAt,
        subjectName: subjects.name,
        subjectCode: subjects.code,
        chapterName: chapters.name,
        attempts: sql<number>`(select count(*)::int from ${questionAttempts} a where a.question_id = ${questions.id})`,
        reports: sql<number>`(select count(*)::int from ${questionReports} r where r.question_id = ${questions.id} and r.status = 'open')`,
      })
      .from(questions)
      .innerJoin(subjects, eq(subjects.id, questions.subjectId))
      .leftJoin(chapters, eq(chapters.id, questions.chapterId))
      .where(where)
      .orderBy(desc(questions.createdAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db
      .select({ value: sql<number>`count(*)::int` })
      .from(questions)
      .innerJoin(subjects, eq(subjects.id, questions.subjectId))
      .where(where),
  ]);

  return { rows, total: countRow?.value ?? 0, page, pageSize };
}
