import {
  boolean,
  date,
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
import { chapters, subjects } from "./content";

export const tasks = pgTable(
  "tasks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    subjectId: uuid("subject_id").references(() => subjects.id, { onDelete: "set null" }),
    chapterId: uuid("chapter_id").references(() => chapters.id, { onDelete: "set null" }),
    priority: text("priority").notNull().default("medium"), // low | medium | high
    dueDate: date("due_date"),
    estimatedMinutes: integer("estimated_minutes").notNull().default(30),
    status: text("status").notNull().default("pending"), // pending | done
    source: text("source").notNull().default("manual"), // manual | timetable | plan | recommendation
    actionHref: text("action_href"),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("tasks_user_due_idx").on(t.userId, t.dueDate, t.status),
    index("tasks_user_status_idx").on(t.userId, t.status),
  ],
);

export const timetableBlocks = pgTable(
  "timetable_blocks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    dayOfWeek: integer("day_of_week").notNull(), // 0 = Monday .. 6 = Sunday
    startMinute: integer("start_minute").notNull(), // minutes from midnight
    endMinute: integer("end_minute").notNull(),
    kind: text("kind").notNull().default("study"), // study | school | coaching | sleep | break | other
    label: text("label"),
    subjectId: uuid("subject_id").references(() => subjects.id, { onDelete: "set null" }),
    chapterId: uuid("chapter_id").references(() => chapters.id, { onDelete: "set null" }),
    task: text("task"),
    priority: text("priority").notNull().default("medium"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("timetable_user_day_idx").on(t.userId, t.dayOfWeek)],
);

export const studySessions = pgTable(
  "study_sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull().default("pomodoro"), // pomodoro | stopwatch | practice | mock | revision | manual
    subjectId: uuid("subject_id").references(() => subjects.id, { onDelete: "set null" }),
    topic: text("topic"),
    minutes: integer("minutes").notNull().default(0),
    note: text("note"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    endedAt: timestamp("ended_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("study_sessions_user_time_idx").on(t.userId, t.startedAt)],
);

export const habits = pgTable(
  "habits",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    name: text("name").notNull(),
    icon: text("icon").notNull().default("check"),
    color: text("color").notNull().default("indigo"),
    targetPerWeek: integer("target_per_week").notNull().default(5),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("habits_user_key_unique").on(t.userId, t.key)],
);

export const habitEntries = pgTable(
  "habit_entries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    habitId: uuid("habit_id")
      .notNull()
      .references(() => habits.id, { onDelete: "cascade" }),
    entryDate: date("entry_date").notNull(),
    completed: boolean("completed").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("habit_entries_unique").on(t.habitId, t.entryDate),
    index("habit_entries_user_date_idx").on(t.userId, t.entryDate),
  ],
);

export const exams = pgTable(
  "exams",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    examDate: timestamp("exam_date", { withTimezone: true }).notNull(),
    target: text("target"),
    isPrimary: boolean("is_primary").notNull().default(false),
    color: text("color").notNull().default("indigo"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("exams_user_date_idx").on(t.userId, t.examDate)],
);

export const achievements = pgTable(
  "achievements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    unlockedAt: timestamp("unlocked_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("achievements_user_key_unique").on(t.userId, t.key)],
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull().default("reminder"),
    title: text("title").notNull(),
    body: text("body"),
    href: text("href"),
    readAt: timestamp("read_at", { withTimezone: true }),
    scheduledFor: timestamp("scheduled_for", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("notifications_user_idx").on(t.userId, t.createdAt)],
);

/** Saved AI/offline study plans so a generated plan can be edited & reused. */
export const studyPlans = pgTable(
  "study_plans",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    horizonDays: integer("horizon_days").notNull().default(7),
    generatedBy: text("generated_by").notNull().default("local"), // local | ai
    plan: jsonb("plan").$type<unknown>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("study_plans_user_idx").on(t.userId, t.createdAt)],
);

export type Task = typeof tasks.$inferSelect;
export type TimetableBlock = typeof timetableBlocks.$inferSelect;
export type StudySession = typeof studySessions.$inferSelect;
export type Habit = typeof habits.$inferSelect;
export type HabitEntry = typeof habitEntries.$inferSelect;
export type Exam = typeof exams.$inferSelect;
export type NotificationRow = typeof notifications.$inferSelect;
export type StudyPlan = typeof studyPlans.$inferSelect;
