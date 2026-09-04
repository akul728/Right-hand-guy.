/**
 * Central app configuration. Branding, feature access tiers and integration
 * availability all read from here so nothing is hardcoded across the UI.
 */

export const appConfig = {
  name: process.env.NEXT_PUBLIC_APP_NAME || "JEE Study OS",
  shortName: process.env.NEXT_PUBLIC_APP_SHORT_NAME || "StudyOS",
  tagline: "Your JEE preparation. One place.",
  description:
    "Practice, revise, plan and understand your preparation from one intelligent workspace.",
  themeColor: "#4f46e5",
} as const;

export const SUBJECT_CODES = ["physics", "chemistry", "mathematics"] as const;
export type SubjectCode = (typeof SUBJECT_CODES)[number];

export const EXAMS = [
  { value: "jee-main", label: "JEE Main" },
  { value: "jee-advanced", label: "JEE Advanced" },
] as const;

export const DIFFICULTIES = ["easy", "medium", "hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const QUESTION_TYPES = [
  { value: "mcq", label: "Single correct (MCQ)" },
  { value: "multiple-correct", label: "Multiple correct" },
  { value: "numerical", label: "Numerical value" },
  { value: "assertion-reason", label: "Assertion & reason" },
] as const;

/** Default daily question goal used by the dashboard, practice hub and nudges. */
export const DAILY_QUESTION_TARGET = 15;

export const MISTAKE_TYPES = [
  { value: "conceptual", label: "Conceptual", hint: "Did not understand the underlying idea" },
  { value: "calculation", label: "Calculation", hint: "Method right, arithmetic/algebra slipped" },
  { value: "misread", label: "Misread", hint: "Missed or misread part of the question" },
  { value: "careless", label: "Careless", hint: "Knew it, marked the wrong thing" },
  { value: "time-pressure", label: "Time pressure", hint: "Rushed because of the clock" },
  { value: "guess", label: "Guess", hint: "Guessed without a method" },
  { value: "formula", label: "Formula", hint: "Wrong or forgotten formula" },
  { value: "other", label: "Other", hint: "Something else" },
] as const;
export type MistakeType = (typeof MISTAKE_TYPES)[number]["value"];

export const CONFIDENCE_LEVELS = [
  { value: "sure", label: "Sure" },
  { value: "unsure", label: "Unsure" },
  { value: "guess", label: "Guess" },
] as const;

/** Feature access tiers — checks go through `canAccess`, never hardcoded. */
export const PLANS = ["free", "pro", "premium"] as const;
export type Plan = (typeof PLANS)[number];

export const FEATURES = {
  practice: "free",
  mockTests: "free",
  analytics: "free",
  notes: "free",
  flashcards: "free",
  mindMaps: "free",
  planner: "free",
  revision: "free",
  aiTutor: "free",
  aiPlanner: "free",
  questionImport: "free",
  dataExport: "free",
} as const;

export type FeatureKey = keyof typeof FEATURES;

const planRank: Record<Plan, number> = { free: 0, pro: 1, premium: 2 };

export function canAccess(feature: FeatureKey, plan: Plan = "free"): boolean {
  const required = FEATURES[feature] as Plan;
  return planRank[plan] >= planRank[required];
}

/**
 * True when a real AI provider is configured through env vars.
 *
 * The single source of truth is `AI_API_KEY`: `AI_PROVIDER`, `AI_BASE_URL` and
 * `AI_MODEL` are all optional refinements. `@/lib/ai/client` re-exports the same
 * rule for server code — keep the two in step.
 */
export function isAiConfigured(): boolean {
  return Boolean(process.env.AI_API_KEY);
}

export const SUBJECT_THEME: Record<string, { text: string; bg: string; ring: string; dot: string; bar: string }> = {
  physics: {
    text: "text-sky-600 dark:text-sky-400",
    bg: "bg-sky-50 dark:bg-sky-500/10",
    ring: "ring-sky-200 dark:ring-sky-500/30",
    dot: "bg-sky-500",
    bar: "bg-sky-500",
  },
  chemistry: {
    text: "text-emerald-600 dark:text-emerald-400",
    bg: "bg-emerald-50 dark:bg-emerald-500/10",
    ring: "ring-emerald-200 dark:ring-emerald-500/30",
    dot: "bg-emerald-500",
    bar: "bg-emerald-500",
  },
  mathematics: {
    text: "text-violet-600 dark:text-violet-400",
    bg: "bg-violet-50 dark:bg-violet-500/10",
    ring: "ring-violet-200 dark:ring-violet-500/30",
    dot: "bg-violet-500",
    bar: "bg-violet-500",
  },
  default: {
    text: "text-slate-600 dark:text-slate-300",
    bg: "bg-slate-100 dark:bg-slate-800",
    ring: "ring-slate-200 dark:ring-slate-700",
    dot: "bg-slate-500",
    bar: "bg-slate-500",
  },
};

export function subjectTheme(code?: string | null) {
  return SUBJECT_THEME[code ?? "default"] ?? SUBJECT_THEME.default;
}
