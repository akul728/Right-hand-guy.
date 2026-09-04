import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { users } from "./auth";

/**
 * Content taxonomy. Exam-agnostic on purpose: a `subjects.examScope` array +
 * `questions.exam` keeps the door open for exams beyond JEE later.
 */
export const subjects = pgTable(
  "subjects",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    code: text("code").notNull(), // physics | chemistry | mathematics
    name: text("name").notNull(),
    color: text("color").notNull().default("indigo"),
    icon: text("icon").notNull().default("atom"),
    examScope: jsonb("exam_scope").$type<string[]>().notNull().default(["jee-main", "jee-advanced"]),
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("subjects_code_unique").on(t.code)],
);

export const chapters = pgTable(
  "chapters",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    classLevel: text("class_level").notNull().default("11"), // 11 | 12
    weightage: integer("weightage").notNull().default(0), // approx % weight, editable by admin
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("chapters_subject_slug_unique").on(t.subjectId, t.slug),
    index("chapters_subject_idx").on(t.subjectId),
  ],
);

export const topics = pgTable(
  "topics",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    chapterId: uuid("chapter_id")
      .notNull()
      .references(() => chapters.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("topics_chapter_slug_unique").on(t.chapterId, t.slug),
    index("topics_chapter_idx").on(t.chapterId),
  ],
);

export type QuestionOption = { key: string; text: string; image?: string | null };

export const questions = pgTable(
  "questions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    exam: text("exam").notNull().default("jee-main"), // jee-main | jee-advanced | practice
    year: integer("year"),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    chapterId: uuid("chapter_id").references(() => chapters.id, { onDelete: "set null" }),
    topicId: uuid("topic_id").references(() => topics.id, { onDelete: "set null" }),
    subtopic: text("subtopic"),
    questionType: text("question_type").notNull().default("mcq"), // mcq | multiple-correct | numerical | assertion-reason | matrix-match
    difficulty: text("difficulty").notNull().default("medium"), // easy | medium | hard
    questionText: text("question_text").notNull(),
    questionImage: text("question_image"),
    options: jsonb("options").$type<QuestionOption[]>().notNull().default([]),
    correctAnswer: text("correct_answer").notNull(),
    numericalTolerance: text("numerical_tolerance"),
    solution: text("solution"),
    concepts: jsonb("concepts").$type<string[]>().notNull().default([]),
    tags: jsonb("tags").$type<string[]>().notNull().default([]),
    source: text("source"),
    /** demo | imported | ai | user — never label AI/demo content as an official PYQ. */
    sourceType: text("source_type").notNull().default("demo"),
    marksCorrect: integer("marks_correct").notNull().default(4),
    marksIncorrect: integer("marks_incorrect").notNull().default(-1),
    isActive: boolean("is_active").notNull().default(true),
    dedupeHash: text("dedupe_hash").notNull(),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("questions_dedupe_unique").on(t.dedupeHash),
    index("questions_subject_idx").on(t.subjectId),
    index("questions_chapter_idx").on(t.chapterId),
    index("questions_topic_idx").on(t.topicId),
    index("questions_filter_idx").on(t.exam, t.subjectId, t.difficulty, t.isActive),
    index("questions_year_idx").on(t.year),
  ],
);

export const questionReports = pgTable(
  "question_reports",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    questionId: uuid("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    reason: text("reason").notNull(),
    details: text("details"),
    status: text("status").notNull().default("open"), // open | resolved | dismissed
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("question_reports_status_idx").on(t.status)],
);

export const formulas = pgTable(
  "formulas",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    chapterId: uuid("chapter_id").references(() => chapters.id, { onDelete: "set null" }),
    topic: text("topic"),
    title: text("title").notNull(),
    expression: text("expression").notNull(),
    description: text("description"),
    tags: jsonb("tags").$type<string[]>().notNull().default([]),
    source: text("source").notNull().default("Seed content"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("formulas_subject_idx").on(t.subjectId)],
);

export const formulaReviews = pgTable(
  "formula_reviews",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    formulaId: uuid("formula_id")
      .notNull()
      .references(() => formulas.id, { onDelete: "cascade" }),
    timesRevised: integer("times_revised").notNull().default(1),
    lastRevisedAt: timestamp("last_revised_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("formula_reviews_unique").on(t.userId, t.formulaId)],
);

export const importBatches = pgTable("import_batches", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  filename: text("filename").notNull(),
  format: text("format").notNull().default("json"),
  total: integer("total").notNull().default(0),
  inserted: integer("inserted").notNull().default(0),
  duplicates: integer("duplicates").notNull().default(0),
  failed: integer("failed").notNull().default(0),
  errors: jsonb("errors").$type<{ row: number; message: string }[]>().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Subject = typeof subjects.$inferSelect;
export type Chapter = typeof chapters.$inferSelect;
export type Topic = typeof topics.$inferSelect;
export type Question = typeof questions.$inferSelect;
export type Formula = typeof formulas.$inferSelect;
