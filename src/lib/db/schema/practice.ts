import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { users } from "./auth";
import { chapters, questions, subjects, topics } from "./content";

/** A practice/quiz/mock run. Mock attempts point back at one of these. */
export const practiceSessions = pgTable(
  "practice_sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    mode: text("mode").notNull().default("practice"), // practice | timed | test | quiz | mistake | mock | pyq
    title: text("title").notNull().default("Practice session"),
    config: jsonb("config").$type<Record<string, unknown>>().notNull().default({}),
    exam: text("exam"),
    subjectId: uuid("subject_id").references(() => subjects.id, { onDelete: "set null" }),
    chapterId: uuid("chapter_id").references(() => chapters.id, { onDelete: "set null" }),
    topicId: uuid("topic_id").references(() => topics.id, { onDelete: "set null" }),
    difficulty: text("difficulty"),
    questionCount: integer("question_count").notNull().default(0),
    timeLimitSeconds: integer("time_limit_seconds"),
    durationSeconds: integer("duration_seconds").notNull().default(0),
    status: text("status").notNull().default("in_progress"), // in_progress | completed | abandoned
    correct: integer("correct").notNull().default(0),
    incorrect: integer("incorrect").notNull().default(0),
    skipped: integer("skipped").notNull().default(0),
    score: real("score").notNull().default(0),
    maxScore: real("max_score").notNull().default(0),
    accuracy: real("accuracy").notNull().default(0),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (t) => [
    index("practice_sessions_user_idx").on(t.userId, t.status),
    index("practice_sessions_started_idx").on(t.userId, t.startedAt),
  ],
);

export const practiceSessionQuestions = pgTable(
  "practice_session_questions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => practiceSessions.id, { onDelete: "cascade" }),
    questionId: uuid("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    position: integer("position").notNull().default(0),
    selectedAnswer: text("selected_answer"),
    isCorrect: boolean("is_correct"),
    timeTakenSeconds: integer("time_taken_seconds").notNull().default(0),
    markedForReview: boolean("marked_for_review").notNull().default(false),
    status: text("status").notNull().default("unanswered"), // unanswered | answered | skipped
    answeredAt: timestamp("answered_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("psq_session_question_unique").on(t.sessionId, t.questionId),
    index("psq_session_idx").on(t.sessionId, t.position),
  ],
);

export const questionAttempts = pgTable(
  "question_attempts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    questionId: uuid("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    sessionId: uuid("session_id").references(() => practiceSessions.id, { onDelete: "set null" }),
    selectedAnswer: text("selected_answer"),
    isCorrect: boolean("is_correct").notNull().default(false),
    timeTakenSeconds: integer("time_taken_seconds").notNull().default(0),
    confidence: text("confidence"), // sure | unsure | guess
    mistakeType: text("mistake_type"), // conceptual | calculation | misread | careless | time-pressure | guess | formula | other
    mode: text("mode").notNull().default("practice"),
    attemptedAt: timestamp("attempted_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("attempts_user_time_idx").on(t.userId, t.attemptedAt),
    index("attempts_user_question_idx").on(t.userId, t.questionId),
    index("attempts_session_idx").on(t.sessionId),
  ],
);

export const mistakes = pgTable(
  "mistakes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    questionId: uuid("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    mistakeType: text("mistake_type").notNull().default("other"),
    note: text("note"),
    timesIncorrect: integer("times_incorrect").notNull().default(1),
    status: text("status").notNull().default("active"), // active | revised
    lastAttemptedAt: timestamp("last_attempted_at", { withTimezone: true }).notNull().defaultNow(),
    revisedAt: timestamp("revised_at", { withTimezone: true }),
    nextReviewAt: timestamp("next_review_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("mistakes_user_question_unique").on(t.userId, t.questionId),
    index("mistakes_user_status_idx").on(t.userId, t.status),
  ],
);

export const bookmarks = pgTable(
  "bookmarks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    itemType: text("item_type").notNull(), // question | note | flashcard | formula | concept
    itemId: uuid("item_id").notNull(),
    label: text("label"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("bookmarks_unique").on(t.userId, t.itemType, t.itemId),
    index("bookmarks_user_type_idx").on(t.userId, t.itemType),
  ],
);

export const mockTests = pgTable(
  "mock_tests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    kind: text("kind").notNull().default("custom"), // quick | chapter | subject | custom | jee-main | jee-advanced
    exam: text("exam").notNull().default("jee-main"),
    config: jsonb("config").$type<Record<string, unknown>>().notNull().default({}),
    durationMinutes: integer("duration_minutes").notNull().default(60),
    totalQuestions: integer("total_questions").notNull().default(30),
    marking: jsonb("marking").$type<{ correct: number; incorrect: number }>().notNull().default({ correct: 4, incorrect: -1 }),
    isTemplate: boolean("is_template").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("mock_tests_user_idx").on(t.userId)],
);

export const mockTestAttempts = pgTable(
  "mock_test_attempts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    mockTestId: uuid("mock_test_id")
      .notNull()
      .references(() => mockTests.id, { onDelete: "cascade" }),
    sessionId: uuid("session_id").references(() => practiceSessions.id, { onDelete: "set null" }),
    status: text("status").notNull().default("in_progress"),
    score: real("score").notNull().default(0),
    maxScore: real("max_score").notNull().default(0),
    accuracy: real("accuracy").notNull().default(0),
    correct: integer("correct").notNull().default(0),
    incorrect: integer("incorrect").notNull().default(0),
    skipped: integer("skipped").notNull().default(0),
    timeTakenSeconds: integer("time_taken_seconds").notNull().default(0),
    analysis: jsonb("analysis").$type<Record<string, unknown>>().notNull().default({}),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
  },
  (t) => [index("mock_attempts_user_idx").on(t.userId, t.startedAt)],
);

export type PracticeSession = typeof practiceSessions.$inferSelect;
export type PracticeSessionQuestion = typeof practiceSessionQuestions.$inferSelect;
export type QuestionAttempt = typeof questionAttempts.$inferSelect;
export type Mistake = typeof mistakes.$inferSelect;
export type MockTest = typeof mockTests.$inferSelect;
export type MockTestAttempt = typeof mockTestAttempts.$inferSelect;
