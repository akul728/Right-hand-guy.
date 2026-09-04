import { createHash } from "node:crypto";
import { z } from "zod";
import { and, eq, inArray } from "drizzle-orm";
import type { Database } from "@/lib/db";
import { chapters, questions, subjects, topics } from "@/lib/db/schema";

/**
 * Shared question ingestion pipeline used by the seeder AND the admin importer,
 * so both paths validate, normalise and de-duplicate identically.
 */

/**
 * CSV files spell "no value" as an empty cell. Without this, z.coerce.number()
 * turns "" into 0 and every row that omits a year is rejected. Applied to both
 * the importer and the admin validate-only pass so they agree exactly.
 */
export function normaliseImportRow(row: unknown): unknown {
  if (!row || typeof row !== "object" || Array.isArray(row)) return row;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row as Record<string, unknown>)) {
    out[key] = typeof value === "string" && value.trim() === "" ? undefined : value;
  }
  return out;
}

export const questionImportSchema = z.object({
  exam: z.string().trim().min(1).default("jee-main"),
  year: z.coerce.number().int().min(1950).max(2100).optional().nullable(),
  subject: z.string().trim().min(1),
  chapter: z.string().trim().min(1),
  topic: z.string().trim().optional().nullable(),
  subtopic: z.string().trim().optional().nullable(),
  question_type: z
    .enum(["mcq", "multiple-correct", "numerical", "assertion-reason", "matrix-match"])
    .default("mcq"),
  difficulty: z.enum(["easy", "medium", "hard"]).default("medium"),
  question_text: z.string().trim().min(5, "Question text is too short"),
  question_image: z.string().trim().url().optional().nullable().or(z.literal("")),
  options: z.union([z.string(), z.array(z.string())]).optional().nullable(),
  correct_answer: z.string().trim().min(1, "Correct answer is required"),
  tolerance: z.union([z.string(), z.number()]).optional().nullable(),
  solution: z.string().trim().optional().nullable(),
  concepts: z.union([z.string(), z.array(z.string())]).optional().nullable(),
  tags: z.union([z.string(), z.array(z.string())]).optional().nullable(),
  source: z.string().trim().optional().nullable(),
  marks_correct: z.coerce.number().optional().nullable(),
  marks_incorrect: z.coerce.number().optional().nullable(),
});

export type QuestionImportRow = z.infer<typeof questionImportSchema>;

export type ImportResult = {
  total: number;
  inserted: number;
  duplicates: number;
  failed: number;
  errors: { row: number; message: string }[];
};

export function questionHash(subjectCode: string, text: string, answer: string): string {
  const normalised = `${subjectCode}|${text.replace(/\s+/g, " ").trim().toLowerCase()}|${answer
    .trim()
    .toLowerCase()}`;
  return createHash("sha256").update(normalised).digest("hex");
}

function toList(value: unknown): string[] {
  if (!value) return [];
  if (Array.isArray(value)) return value.map((v) => String(v).trim()).filter(Boolean);
  return String(value)
    .split(/[|;]/)
    .map((v) => v.trim())
    .filter(Boolean);
}

const slugify = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 80);

/** Very small RFC4180-ish CSV parser (handles quoted fields and newlines). */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else inQuotes = false;
      } else field += char;
      continue;
    }
    if (char === '"') inQuotes = true;
    else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (char !== "\r") field += char;
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  if (rows.length === 0) return [];
  const header = rows[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, "_"));
  return rows
    .slice(1)
    .filter((r) => r.some((cell) => cell.trim() !== ""))
    .map((r) => Object.fromEntries(header.map((h, idx) => [h, (r[idx] ?? "").trim()])));
}

type TaxonomyIndex = {
  subjectByCode: Map<string, string>;
  chapterKeyToId: Map<string, string>;
  topicKeyToId: Map<string, string>;
};

async function loadTaxonomy(db: Database): Promise<TaxonomyIndex> {
  const [subjectRows, chapterRows, topicRows] = await Promise.all([
    db.select({ id: subjects.id, code: subjects.code, name: subjects.name }).from(subjects),
    db.select({ id: chapters.id, subjectId: chapters.subjectId, slug: chapters.slug, name: chapters.name }).from(chapters),
    db.select({ id: topics.id, chapterId: topics.chapterId, slug: topics.slug, name: topics.name }).from(topics),
  ]);

  const subjectByCode = new Map<string, string>();
  for (const s of subjectRows) {
    subjectByCode.set(s.code.toLowerCase(), s.id);
    subjectByCode.set(s.name.toLowerCase(), s.id);
  }
  const chapterKeyToId = new Map<string, string>();
  for (const c of chapterRows) {
    chapterKeyToId.set(`${c.subjectId}:${c.slug}`, c.id);
    chapterKeyToId.set(`${c.subjectId}:${slugify(c.name)}`, c.id);
  }
  const topicKeyToId = new Map<string, string>();
  for (const t of topicRows) {
    topicKeyToId.set(`${t.chapterId}:${t.slug}`, t.id);
    topicKeyToId.set(`${t.chapterId}:${slugify(t.name)}`, t.id);
  }
  return { subjectByCode, chapterKeyToId, topicKeyToId };
}

export type ImportOptions = {
  sourceType?: "demo" | "imported" | "ai" | "user";
  defaultSource?: string;
  createdBy?: string | null;
  /** Create chapters/topics that don't exist instead of failing the row. */
  createMissingTaxonomy?: boolean;
};

export async function importQuestions(
  db: Database,
  rawRows: unknown[],
  options: ImportOptions = {},
): Promise<ImportResult> {
  const {
    sourceType = "imported",
    defaultSource = "Imported dataset",
    createdBy = null,
    createMissingTaxonomy = true,
  } = options;

  const result: ImportResult = { total: rawRows.length, inserted: 0, duplicates: 0, failed: 0, errors: [] };
  if (rawRows.length === 0) return result;

  const taxonomy = await loadTaxonomy(db);
  const prepared: (typeof questions.$inferInsert)[] = [];
  const seenHashes = new Set<string>();

  for (let index = 0; index < rawRows.length; index += 1) {
    const rowNumber = index + 1;
    const parsed = questionImportSchema.safeParse(normaliseImportRow(rawRows[index]));
    if (!parsed.success) {
      result.failed += 1;
      result.errors.push({
        row: rowNumber,
        message: parsed.error.issues.map((i) => `${i.path.join(".") || "row"}: ${i.message}`).join("; "),
      });
      continue;
    }
    const row = parsed.data;
    const subjectId = taxonomy.subjectByCode.get(row.subject.toLowerCase());
    if (!subjectId) {
      result.failed += 1;
      result.errors.push({ row: rowNumber, message: `Unknown subject "${row.subject}"` });
      continue;
    }

    const chapterSlug = slugify(row.chapter);
    let chapterId = taxonomy.chapterKeyToId.get(`${subjectId}:${chapterSlug}`);
    if (!chapterId) {
      if (!createMissingTaxonomy) {
        result.failed += 1;
        result.errors.push({ row: rowNumber, message: `Unknown chapter "${row.chapter}"` });
        continue;
      }
      const [created] = await db
        .insert(chapters)
        .values({ subjectId, name: row.chapter, slug: chapterSlug, classLevel: "12", sortOrder: 999 })
        .returning({ id: chapters.id });
      chapterId = created.id;
      taxonomy.chapterKeyToId.set(`${subjectId}:${chapterSlug}`, chapterId);
    }

    let topicId: string | null = null;
    if (row.topic) {
      const topicSlug = slugify(row.topic);
      topicId = taxonomy.topicKeyToId.get(`${chapterId}:${topicSlug}`) ?? null;
      if (!topicId && createMissingTaxonomy) {
        const [created] = await db
          .insert(topics)
          .values({ chapterId, name: row.topic, slug: topicSlug, sortOrder: 999 })
          .returning({ id: topics.id });
        topicId = created.id;
        taxonomy.topicKeyToId.set(`${chapterId}:${topicSlug}`, topicId);
      }
    }

    const optionList = toList(row.options);
    if (row.question_type !== "numerical" && optionList.length < 2) {
      result.failed += 1;
      result.errors.push({ row: rowNumber, message: "MCQ rows need at least 2 options" });
      continue;
    }

    const optionObjects = optionList.map((text, i) => ({ key: String.fromCharCode(65 + i), text }));
    let answer = row.correct_answer.trim();
    if (row.question_type !== "numerical") {
      const byKey = optionObjects.find((o) => o.key.toLowerCase() === answer.toLowerCase());
      const byText = optionObjects.find((o) => o.text.toLowerCase() === answer.toLowerCase());
      const byIndex = /^[1-9]$/.test(answer) ? optionObjects[Number(answer) - 1] : undefined;
      const match = byKey ?? byText ?? byIndex;
      if (!match) {
        result.failed += 1;
        result.errors.push({ row: rowNumber, message: `Correct answer "${answer}" does not match any option` });
        continue;
      }
      answer = match.key;
    } else if (Number.isNaN(Number(answer))) {
      result.failed += 1;
      result.errors.push({ row: rowNumber, message: `Numerical answer "${answer}" is not a number` });
      continue;
    }

    const hash = questionHash(row.subject.toLowerCase(), row.question_text, answer);
    if (seenHashes.has(hash)) {
      result.duplicates += 1;
      continue;
    }
    seenHashes.add(hash);

    prepared.push({
      exam: row.exam.toLowerCase().replace(/\s+/g, "-"),
      year: row.year ?? null,
      subjectId,
      chapterId,
      topicId,
      subtopic: row.subtopic ?? null,
      questionType: row.question_type,
      difficulty: row.difficulty,
      questionText: row.question_text,
      questionImage: row.question_image || null,
      options: optionObjects,
      correctAnswer: answer,
      numericalTolerance: row.tolerance != null && row.tolerance !== "" ? String(row.tolerance) : null,
      solution: row.solution ?? null,
      concepts: toList(row.concepts),
      tags: toList(row.tags),
      source: row.source ?? defaultSource,
      sourceType,
      marksCorrect: row.marks_correct ?? 4,
      marksIncorrect: row.marks_incorrect ?? -1,
      dedupeHash: hash,
      createdBy,
    });
  }

  if (prepared.length > 0) {
    const hashes = prepared.map((p) => p.dedupeHash);
    const existing = new Set(
      (
        await db
          .select({ dedupeHash: questions.dedupeHash })
          .from(questions)
          .where(inArray(questions.dedupeHash, hashes))
      ).map((r) => r.dedupeHash),
    );
    const fresh = prepared.filter((p) => !existing.has(p.dedupeHash));
    result.duplicates += prepared.length - fresh.length;

    for (let i = 0; i < fresh.length; i += 100) {
      const batch = fresh.slice(i, i + 100);
      await db.insert(questions).values(batch);
      result.inserted += batch.length;
    }
  }

  return result;
}

/** Look up a chapter id by subject code + chapter slug (used by the seeder). */
export async function findChapterId(db: Database, subjectCode: string, chapterSlug: string) {
  const [row] = await db
    .select({ id: chapters.id })
    .from(chapters)
    .innerJoin(subjects, eq(subjects.id, chapters.subjectId))
    .where(and(eq(subjects.code, subjectCode), eq(chapters.slug, chapterSlug)))
    .limit(1);
  return row?.id ?? null;
}

export const CSV_TEMPLATE_HEADERS = [
  "exam",
  "year",
  "subject",
  "chapter",
  "topic",
  "question_type",
  "difficulty",
  "question_text",
  "options",
  "correct_answer",
  "tolerance",
  "solution",
  "concepts",
  "tags",
  "source",
];
