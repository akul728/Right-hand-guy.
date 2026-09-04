import "server-only";
import { and, asc, count, desc, eq, gte, ilike, inArray, isNotNull, lte, notInArray, or, sql, type SQL } from "drizzle-orm";
import { getDb } from "@/lib/db";
import {
  bookmarks,
  chapters,
  mistakes,
  questionAttempts,
  questions,
  subjects,
  topics,
  type Question,
} from "@/lib/db/schema";

export type QuestionFilters = {
  exam?: string;
  subject?: string; // code or id
  chapter?: string; // id or slug
  topic?: string; // id
  year?: number;
  difficulty?: string;
  questionType?: string;
  search?: string;
  sourceType?: string;
  includeInactive?: boolean;
};

export type QuestionListItem = {
  id: string;
  exam: string;
  year: number | null;
  difficulty: string;
  questionType: string;
  questionText: string;
  sourceType: string;
  source: string | null;
  isActive: boolean;
  subjectCode: string;
  subjectName: string;
  chapterName: string | null;
  chapterId: string | null;
  topicName: string | null;
  bookmarked: boolean;
  attempts: number;
  lastCorrect: boolean | null;
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function buildFilterConditions(filters: QuestionFilters): Promise<SQL[]> {
  const conditions: SQL[] = [];
  if (!filters.includeInactive) conditions.push(eq(questions.isActive, true));
  if (filters.exam && filters.exam !== "all") conditions.push(eq(questions.exam, filters.exam));
  if (filters.difficulty && filters.difficulty !== "all") conditions.push(eq(questions.difficulty, filters.difficulty));
  if (filters.questionType && filters.questionType !== "all")
    conditions.push(eq(questions.questionType, filters.questionType));
  if (filters.year) conditions.push(eq(questions.year, filters.year));
  if (filters.sourceType && filters.sourceType !== "all") conditions.push(eq(questions.sourceType, filters.sourceType));
  if (filters.search) {
    const like = `%${filters.search}%`;
    conditions.push(or(ilike(questions.questionText, like), ilike(questions.solution, like))!);
  }

  if (filters.subject && filters.subject !== "all") {
    if (UUID_RE.test(filters.subject)) conditions.push(eq(questions.subjectId, filters.subject));
    else {
      const db = await getDb();
      const [row] = await db.select({ id: subjects.id }).from(subjects).where(eq(subjects.code, filters.subject)).limit(1);
      if (row) conditions.push(eq(questions.subjectId, row.id));
    }
  }

  if (filters.chapter && filters.chapter !== "all") {
    if (UUID_RE.test(filters.chapter)) conditions.push(eq(questions.chapterId, filters.chapter));
    else {
      const db = await getDb();
      const [row] = await db.select({ id: chapters.id }).from(chapters).where(eq(chapters.slug, filters.chapter)).limit(1);
      if (row) conditions.push(eq(questions.chapterId, row.id));
    }
  }

  if (filters.topic && filters.topic !== "all" && UUID_RE.test(filters.topic)) {
    conditions.push(eq(questions.topicId, filters.topic));
  }

  return conditions;
}

export async function listQuestions({
  filters,
  userId,
  page = 1,
  pageSize = 20,
}: {
  filters: QuestionFilters;
  userId: string;
  page?: number;
  pageSize?: number;
}): Promise<{ items: QuestionListItem[]; total: number; page: number; pageSize: number }> {
  const db = await getDb();
  const conditions = await buildFilterConditions(filters);
  const where = conditions.length ? and(...conditions) : undefined;

  const [{ value: total }] = await db
    .select({ value: count() })
    .from(questions)
    .where(where);

  const rows = await db
    .select({
      id: questions.id,
      exam: questions.exam,
      year: questions.year,
      difficulty: questions.difficulty,
      questionType: questions.questionType,
      questionText: questions.questionText,
      sourceType: questions.sourceType,
      source: questions.source,
      isActive: questions.isActive,
      subjectCode: subjects.code,
      subjectName: subjects.name,
      chapterId: chapters.id,
      chapterName: chapters.name,
      topicName: topics.name,
    })
    .from(questions)
    .innerJoin(subjects, eq(subjects.id, questions.subjectId))
    .leftJoin(chapters, eq(chapters.id, questions.chapterId))
    .leftJoin(topics, eq(topics.id, questions.topicId))
    .where(where)
    .orderBy(desc(questions.year), asc(questions.createdAt))
    .limit(pageSize)
    .offset((page - 1) * pageSize);

  const ids = rows.map((r) => r.id);
  const [bookmarkRows, attemptRows] = ids.length
    ? await Promise.all([
        db
          .select({ itemId: bookmarks.itemId })
          .from(bookmarks)
          .where(and(eq(bookmarks.userId, userId), eq(bookmarks.itemType, "question"), inArray(bookmarks.itemId, ids))),
        db
          .select({
            questionId: questionAttempts.questionId,
            attempts: sql<number>`count(*)::int`,
            lastCorrect: sql<boolean>`(array_agg(${questionAttempts.isCorrect} order by ${questionAttempts.attemptedAt} desc))[1]`,
          })
          .from(questionAttempts)
          .where(and(eq(questionAttempts.userId, userId), inArray(questionAttempts.questionId, ids)))
          .groupBy(questionAttempts.questionId),
      ])
    : [[], []];

  const bookmarked = new Set(bookmarkRows.map((b) => b.itemId));
  const attemptMap = new Map(attemptRows.map((a) => [a.questionId, a]));

  return {
    items: rows.map((row) => ({
      ...row,
      bookmarked: bookmarked.has(row.id),
      attempts: attemptMap.get(row.id)?.attempts ?? 0,
      lastCorrect: attemptMap.get(row.id)?.lastCorrect ?? null,
    })),
    total,
    page,
    pageSize,
  };
}

export type QuestionDetail = Question & {
  subjectCode: string;
  subjectName: string;
  chapterName: string | null;
  topicName: string | null;
};

export async function getQuestionDetail(id: string): Promise<QuestionDetail | null> {
  const db = await getDb();
  const [row] = await db
    .select({
      question: questions,
      subjectCode: subjects.code,
      subjectName: subjects.name,
      chapterName: chapters.name,
      topicName: topics.name,
    })
    .from(questions)
    .innerJoin(subjects, eq(subjects.id, questions.subjectId))
    .leftJoin(chapters, eq(chapters.id, questions.chapterId))
    .leftJoin(topics, eq(topics.id, questions.topicId))
    .where(eq(questions.id, id))
    .limit(1);

  if (!row) return null;
  return {
    ...row.question,
    subjectCode: row.subjectCode,
    subjectName: row.subjectName,
    chapterName: row.chapterName,
    topicName: row.topicName,
  };
}

export type SessionPickConfig = QuestionFilters & {
  count: number;
  strategy?: "random" | "mistakes" | "bookmarks" | "unattempted" | "weak";
};

/** Chooses the question set for a new session, honouring the chosen strategy. */
export async function pickQuestionsForSession(userId: string, config: SessionPickConfig): Promise<string[]> {
  const db = await getDb();
  const conditions = await buildFilterConditions(config);

  if (config.strategy === "mistakes") {
    const rows = await db
      .select({ id: questions.id })
      .from(mistakes)
      .innerJoin(questions, eq(questions.id, mistakes.questionId))
      .where(and(eq(mistakes.userId, userId), eq(mistakes.status, "active"), ...conditions))
      .orderBy(desc(mistakes.timesIncorrect), desc(mistakes.lastAttemptedAt))
      .limit(config.count);
    return rows.map((r) => r.id);
  }

  if (config.strategy === "bookmarks") {
    const rows = await db
      .select({ id: questions.id })
      .from(bookmarks)
      .innerJoin(questions, eq(questions.id, bookmarks.itemId))
      .where(and(eq(bookmarks.userId, userId), eq(bookmarks.itemType, "question"), ...conditions))
      .orderBy(desc(bookmarks.createdAt))
      .limit(config.count);
    return rows.map((r) => r.id);
  }

  if (config.strategy === "unattempted") {
    const attempted = db
      .select({ id: questionAttempts.questionId })
      .from(questionAttempts)
      .where(eq(questionAttempts.userId, userId));
    const rows = await db
      .select({ id: questions.id })
      .from(questions)
      .where(and(...conditions, notInArray(questions.id, attempted)))
      .orderBy(sql`random()`)
      .limit(config.count);
    if (rows.length > 0) return rows.map((r) => r.id);
  }

  const rows = await db
    .select({ id: questions.id })
    .from(questions)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(sql`random()`)
    .limit(config.count);
  return rows.map((r) => r.id);
}

export type GradeResult = { isCorrect: boolean; normalisedAnswer: string };

/** Answer grading for every supported question format. */
export function gradeAnswer(question: Pick<Question, "questionType" | "correctAnswer" | "numericalTolerance">, answer: string): GradeResult {
  const given = (answer ?? "").trim();
  if (!given) return { isCorrect: false, normalisedAnswer: "" };

  if (question.questionType === "numerical") {
    const expected = Number(question.correctAnswer);
    const value = Number(given);
    if (Number.isNaN(value) || Number.isNaN(expected)) return { isCorrect: false, normalisedAnswer: given };
    const tolerance = question.numericalTolerance ? Math.abs(Number(question.numericalTolerance)) : 0.01;
    return { isCorrect: Math.abs(value - expected) <= (Number.isNaN(tolerance) ? 0.01 : tolerance), normalisedAnswer: given };
  }

  if (question.questionType === "multiple-correct") {
    const normalise = (value: string) =>
      value
        .split(/[,\s]+/)
        .map((v) => v.trim().toUpperCase())
        .filter(Boolean)
        .sort()
        .join(",");
    const normalised = normalise(given);
    return { isCorrect: normalised === normalise(question.correctAnswer), normalisedAnswer: normalised };
  }

  const normalised = given.trim().toUpperCase();
  return { isCorrect: normalised === question.correctAnswer.trim().toUpperCase(), normalisedAnswer: normalised };
}

/** Distinct years available for the year filter (empty until PYQs are imported). */
export async function getAvailableYears(): Promise<number[]> {
  const db = await getDb();
  const rows = await db
    .selectDistinct({ year: questions.year })
    .from(questions)
    .where(and(eq(questions.isActive, true), isNotNull(questions.year)))
    .orderBy(desc(questions.year));
  return rows.map((r) => r.year!).filter(Boolean);
}

export async function getTaxonomy() {
  const db = await getDb();
  const [subjectRows, chapterRows, topicRows] = await Promise.all([
    db.select().from(subjects).where(eq(subjects.isActive, true)).orderBy(asc(subjects.sortOrder)),
    db
      .select({
        id: chapters.id,
        name: chapters.name,
        slug: chapters.slug,
        subjectId: chapters.subjectId,
        classLevel: chapters.classLevel,
        weightage: chapters.weightage,
      })
      .from(chapters)
      .where(eq(chapters.isActive, true))
      .orderBy(asc(chapters.sortOrder)),
    db
      .select({ id: topics.id, name: topics.name, chapterId: topics.chapterId })
      .from(topics)
      .where(eq(topics.isActive, true))
      .orderBy(asc(topics.sortOrder)),
  ]);
  return { subjects: subjectRows, chapters: chapterRows, topics: topicRows };
}

export async function getQuestionCounts(filters: QuestionFilters) {
  const db = await getDb();
  const conditions = await buildFilterConditions(filters);
  const [row] = await db
    .select({ value: count() })
    .from(questions)
    .where(conditions.length ? and(...conditions) : undefined);
  return row?.value ?? 0;
}

export async function getBankStats() {
  const db = await getDb();
  const [totals] = await db
    .select({
      total: count(),
      demo: sql<number>`sum(case when ${questions.sourceType} = 'demo' then 1 else 0 end)::int`,
      pyq: sql<number>`sum(case when ${questions.sourceType} = 'pyq' then 1 else 0 end)::int`,
      imported: sql<number>`sum(case when ${questions.sourceType} = 'imported' then 1 else 0 end)::int`,
      ai: sql<number>`sum(case when ${questions.sourceType} = 'ai' then 1 else 0 end)::int`,
    })
    .from(questions)
    .where(eq(questions.isActive, true));
  return totals ?? { total: 0, demo: 0, pyq: 0, imported: 0, ai: 0 };
}

export const dateHelpers = { gte, lte };
