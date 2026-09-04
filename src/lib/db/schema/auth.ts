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

/** Accounts. Passwords are never stored — only a scrypt hash + salt. */
export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    role: text("role").notNull().default("student"), // student | admin
    plan: text("plan").notNull().default("free"), // free | pro | premium
    isActive: boolean("is_active").notNull().default(true),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("users_email_unique").on(t.email)],
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    userAgent: text("user_agent"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("sessions_token_hash_unique").on(t.tokenHash),
    index("sessions_user_idx").on(t.userId),
  ],
);

export const passwordResetTokens = pgTable(
  "password_reset_tokens",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("password_reset_token_hash_unique").on(t.tokenHash),
    index("password_reset_user_idx").on(t.userId),
  ],
);

/** Student profile captured during onboarding. */
export const profiles = pgTable(
  "profiles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    classLevel: text("class_level").notNull().default("12"), // 11 | 12 | dropper
    targetExam: text("target_exam").notNull().default("both"), // main | advanced | both
    examDate: date("exam_date"),
    prepLevel: text("prep_level").notNull().default("beginner"), // starting | beginner | intermediate | advanced
    dailyStudyMinutes: integer("daily_study_minutes").notNull().default(180),
    targetScore: integer("target_score"),
    targetRank: integer("target_rank"),
    subjects: jsonb("subjects").$type<string[]>().notNull().default(["physics", "chemistry", "mathematics"]),
    onboardingCompleted: boolean("onboarding_completed").notNull().default(false),
    startedPrepOn: date("started_prep_on"),
    avatarColor: text("avatar_color").notNull().default("indigo"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("profiles_user_unique").on(t.userId)],
);

export const userSettings = pgTable(
  "user_settings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    theme: text("theme").notNull().default("system"), // light | dark | system
    accent: text("accent").notNull().default("indigo"),
    notificationsEnabled: boolean("notifications_enabled").notNull().default(true),
    remindRevision: boolean("remind_revision").notNull().default(true),
    remindTasks: boolean("remind_tasks").notNull().default(true),
    remindHabits: boolean("remind_habits").notNull().default(false),
    remindExamCountdown: boolean("remind_exam_countdown").notNull().default(true),
    pomodoroFocusMinutes: integer("pomodoro_focus_minutes").notNull().default(25),
    pomodoroShortBreak: integer("pomodoro_short_break").notNull().default(5),
    pomodoroLongBreak: integer("pomodoro_long_break").notNull().default(15),
    pomodoroCycles: integer("pomodoro_cycles").notNull().default(4),
    soundEnabled: boolean("sound_enabled").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("user_settings_user_unique").on(t.userId)],
);

/**
 * Per-day AI request counter. Feature tiers are enforced against this, so the
 * FREE/PRO/PREMIUM architecture is backed by real stored usage rather than a
 * constant that nothing reads. No payment data is stored anywhere.
 */
export const aiUsage = pgTable(
  "ai_usage",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    usageDate: date("usage_date").notNull(),
    requests: integer("requests").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("ai_usage_user_day_unique").on(t.userId, t.usageDate)],
);

export type AiUsage = typeof aiUsage.$inferSelect;
export type User = typeof users.$inferSelect;
export type Profile = typeof profiles.$inferSelect;
export type UserSettings = typeof userSettings.$inferSelect;
