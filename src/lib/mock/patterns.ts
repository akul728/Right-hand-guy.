import "server-only";
import { and, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { questions, subjects } from "@/lib/db/schema";

export type MockSection = {
  subject: string; // subject code
  count: number;
  difficulty?: string;
  questionType?: string;
};

export type MockPattern = {
  id: string;
  title: string;
  exam: string;
  kind: string;
  description: string;
  durationMinutes: number;
  marking: { correct: number; incorrect: number };
  sections: MockSection[];
};

/**
 * Exam patterns. These describe the *shape* of a paper (counts, timing,
 * marking) — the questions themselves always come from your own bank.
 */
export const MOCK_PATTERNS: MockPattern[] = [
  {
    id: "jee-main-full",
    title: "JEE Main — full paper",
    exam: "jee-main",
    kind: "jee-main",
    description: "75 questions, 3 hours, +4 / −1. Three equal sections.",
    durationMinutes: 180,
    marking: { correct: 4, incorrect: -1 },
    sections: [
      { subject: "physics", count: 25 },
      { subject: "chemistry", count: 25 },
      { subject: "mathematics", count: 25 },
    ],
  },
  {
    id: "jee-main-half",
    title: "JEE Main — half paper",
    exam: "jee-main",
    kind: "jee-main",
    description: "36 questions in 90 minutes. Same marking, half the endurance.",
    durationMinutes: 90,
    marking: { correct: 4, incorrect: -1 },
    sections: [
      { subject: "physics", count: 12 },
      { subject: "chemistry", count: 12 },
      { subject: "mathematics", count: 12 },
    ],
  },
  {
    id: "jee-advanced-style",
    title: "JEE Advanced style",
    exam: "jee-advanced",
    kind: "jee-advanced",
    description: "Harder questions, +4 / −2, 3 hours. Built for depth, not speed.",
    durationMinutes: 180,
    marking: { correct: 4, incorrect: -2 },
    sections: [
      { subject: "physics", count: 18, difficulty: "hard" },
      { subject: "chemistry", count: 18, difficulty: "hard" },
      { subject: "mathematics", count: 18, difficulty: "hard" },
    ],
  },
  {
    id: "subject-physics",
    title: "Physics sectional",
    exam: "jee-main",
    kind: "subject",
    description: "25 physics questions in 60 minutes.",
    durationMinutes: 60,
    marking: { correct: 4, incorrect: -1 },
    sections: [{ subject: "physics", count: 25 }],
  },
  {
    id: "subject-chemistry",
    title: "Chemistry sectional",
    exam: "jee-main",
    kind: "subject",
    description: "25 chemistry questions in 60 minutes.",
    durationMinutes: 60,
    marking: { correct: 4, incorrect: -1 },
    sections: [{ subject: "chemistry", count: 25 }],
  },
  {
    id: "subject-mathematics",
    title: "Mathematics sectional",
    exam: "jee-main",
    kind: "subject",
    description: "25 maths questions in 60 minutes.",
    durationMinutes: 60,
    marking: { correct: 4, incorrect: -1 },
    sections: [{ subject: "mathematics", count: 25 }],
  },
];

export function findPattern(id: string): MockPattern | undefined {
  return MOCK_PATTERNS.find((pattern) => pattern.id === id);
}

export type SectionAvailability = MockSection & {
  available: number;
  subjectName: string;
  shortfall: number;
};

/** How many questions the bank can actually supply for each section. */
export async function checkAvailability(sections: MockSection[]): Promise<SectionAvailability[]> {
  const db = await getDb();
  const result: SectionAvailability[] = [];

  for (const section of sections) {
    const conditions = [eq(questions.isActive, true), eq(subjects.code, section.subject)];
    if (section.difficulty && section.difficulty !== "all") conditions.push(eq(questions.difficulty, section.difficulty));
    if (section.questionType && section.questionType !== "all")
      conditions.push(eq(questions.questionType, section.questionType));

    const [row] = await db
      .select({ value: sql<number>`count(*)::int`, subjectName: sql<string>`max(${subjects.name})` })
      .from(questions)
      .innerJoin(subjects, eq(subjects.id, questions.subjectId))
      .where(and(...conditions));

    const available = row?.value ?? 0;
    result.push({
      ...section,
      available,
      subjectName: row?.subjectName ?? section.subject,
      shortfall: Math.max(0, section.count - available),
    });
  }

  return result;
}

/** Picks the question ids for each section, in section order. */
export async function buildPaper(sections: MockSection[]): Promise<{ questionIds: string[]; perSection: number[] }> {
  const db = await getDb();
  const questionIds: string[] = [];
  const perSection: number[] = [];
  const used = new Set<string>();

  for (const section of sections) {
    const conditions = [eq(questions.isActive, true), eq(subjects.code, section.subject)];
    if (section.difficulty && section.difficulty !== "all") conditions.push(eq(questions.difficulty, section.difficulty));
    if (section.questionType && section.questionType !== "all")
      conditions.push(eq(questions.questionType, section.questionType));

    const rows = await db
      .select({ id: questions.id })
      .from(questions)
      .innerJoin(subjects, eq(subjects.id, questions.subjectId))
      .where(and(...conditions))
      .orderBy(sql`random()`)
      .limit(section.count * 2);

    const picked = rows.map((r) => r.id).filter((id) => !used.has(id)).slice(0, section.count);
    picked.forEach((id) => used.add(id));
    questionIds.push(...picked);
    perSection.push(picked.length);
  }

  return { questionIds, perSection };
}

export async function subjectNamesByCode(): Promise<Record<string, string>> {
  const db = await getDb();
  const rows = await db.select({ code: subjects.code, name: subjects.name }).from(subjects);
  return Object.fromEntries(rows.map((row) => [row.code, row.name]));
}

/** Sectional analysis for a finished mock, computed from stored answers. */
export type SectionResult = {
  subject: string;
  subjectName: string;
  total: number;
  attempted: number;
  correct: number;
  incorrect: number;
  score: number;
  accuracy: number;
  timeSeconds: number;
};

export async function questionSubjects(questionIds: string[]): Promise<Map<string, { code: string; name: string }>> {
  if (questionIds.length === 0) return new Map();
  const db = await getDb();
  const rows = await db
    .select({ id: questions.id, code: subjects.code, name: subjects.name })
    .from(questions)
    .innerJoin(subjects, eq(subjects.id, questions.subjectId))
    .where(inArray(questions.id, questionIds));
  return new Map(rows.map((row) => [row.id, { code: row.code, name: row.name }]));
}
