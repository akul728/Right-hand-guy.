import {
  Atom,
  BarChart3,
  BookOpen,
  Brain,
  Bug,
  Calculator,
  CalendarClock,
  CalendarDays,
  ClipboardList,
  Compass,
  FileStack,
  FlaskConical,
  Gauge,
  GraduationCap,
  Hourglass,
  LayoutDashboard,
  LibraryBig,
  ListChecks,
  Network,
  NotebookPen,
  Repeat,
  Settings,
  Shapes,
  Sparkles,
  Target,
  Timer,
  TrendingUp,
  Trophy,
  User,
  Wrench,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: React.ElementType;
  exact?: boolean;
  description?: string;
};

export const primaryNav: NavItem[] = [
  { href: "/dashboard", label: "Home", icon: LayoutDashboard, exact: true },
  { href: "/practice", label: "Practice", icon: Target },
  { href: "/learn", label: "Learn", icon: BookOpen },
  { href: "/planner", label: "Planner", icon: CalendarDays },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/tools", label: "Tools", icon: Wrench },
];

export const secondaryNav: NavItem[] = [
  { href: "/profile", label: "Profile", icon: User },
  { href: "/settings", label: "Settings", icon: Settings },
];

export const mobileNav: NavItem[] = [
  { href: "/dashboard", label: "Home", icon: LayoutDashboard, exact: true },
  { href: "/practice", label: "Practice", icon: Target },
  { href: "/planner", label: "Planner", icon: CalendarDays },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/more", label: "More", icon: Compass },
];

export const practiceNav: NavItem[] = [
  { href: "/practice", label: "Overview", icon: Target, exact: true },
  { href: "/practice/questions", label: "Question bank", icon: LibraryBig },
  { href: "/practice/sessions", label: "History", icon: FileStack },
  { href: "/practice/mock", label: "Mock tests", icon: ClipboardList },
  { href: "/practice/mistakes", label: "Mistake book", icon: Bug },
  { href: "/practice/bookmarks", label: "Saved", icon: BookOpen },
];

export const learnNav: NavItem[] = [
  { href: "/learn", label: "Overview", icon: BookOpen, exact: true },
  { href: "/learn/concepts", label: "Concept explainer", icon: Brain },
  { href: "/learn/notes", label: "Notes", icon: NotebookPen },
  { href: "/learn/flashcards", label: "Flashcards", icon: Shapes },
  { href: "/learn/mind-maps", label: "Mind maps", icon: Network },
  { href: "/learn/formulas", label: "Formula sheets", icon: FlaskConical },
  { href: "/learn/revision", label: "Revision", icon: Repeat },
];

export const plannerNav: NavItem[] = [
  { href: "/planner", label: "Overview", icon: CalendarDays, exact: true },
  { href: "/planner/tasks", label: "To-do", icon: ListChecks },
  { href: "/planner/timetable", label: "Timetable", icon: CalendarClock },
  { href: "/planner/habits", label: "Habits", icon: TrendingUp },
  { href: "/planner/exams", label: "Exam countdown", icon: Hourglass },
  { href: "/planner/study-plan", label: "Study plan", icon: Sparkles },
];

export const analyticsNav: NavItem[] = [
  { href: "/analytics", label: "Overview", icon: BarChart3, exact: true },
  { href: "/analytics/subjects", label: "Subjects", icon: Atom },
  { href: "/analytics/chapters", label: "Chapters", icon: LibraryBig },
  { href: "/analytics/mistakes", label: "Mistakes", icon: Bug },
  { href: "/analytics/study", label: "Study time", icon: Gauge },
];

export type ToolCard = {
  href: string;
  title: string;
  description: string;
  icon: React.ElementType;
  group: "practice" | "learn" | "plan" | "utility";
  accent: string;
};

/** Dashboard/Tools grid — every card opens a real, working feature. */
export const toolCards: ToolCard[] = [
  {
    href: "/practice/questions?exam=jee-main",
    title: "PYQ Practice",
    description: "Filter previous-year style questions by exam, chapter and difficulty.",
    icon: LibraryBig,
    group: "practice",
    accent: "from-indigo-500/15 to-indigo-500/5 text-indigo-600 dark:text-indigo-300",
  },
  {
    href: "/practice/new",
    title: "Custom Practice",
    description: "Build a session: subject, chapter, count, difficulty and timer.",
    icon: Target,
    group: "practice",
    accent: "from-sky-500/15 to-sky-500/5 text-sky-600 dark:text-sky-300",
  },
  {
    href: "/practice/mock",
    title: "Mock Test",
    description: "Full exam-pattern tests with navigator, review flags and autosave.",
    icon: ClipboardList,
    group: "practice",
    accent: "from-violet-500/15 to-violet-500/5 text-violet-600 dark:text-violet-300",
  },
  {
    href: "/practice/mistakes",
    title: "Mistake Book",
    description: "Everything you got wrong, tagged by why you got it wrong.",
    icon: Bug,
    group: "practice",
    accent: "from-rose-500/15 to-rose-500/5 text-rose-600 dark:text-rose-300",
  },
  {
    href: "/practice/quiz",
    title: "Quiz Generator",
    description: "Instant quiz from your question bank by topic and difficulty.",
    icon: Sparkles,
    group: "practice",
    accent: "from-amber-500/15 to-amber-500/5 text-amber-600 dark:text-amber-300",
  },
  {
    href: "/learn/concepts",
    title: "Concept Explainer",
    description: "Structured explanations, formulas, pitfalls and a quick recap.",
    icon: Brain,
    group: "learn",
    accent: "from-emerald-500/15 to-emerald-500/5 text-emerald-600 dark:text-emerald-300",
  },
  {
    href: "/learn/flashcards",
    title: "Flashcard Maker",
    description: "Create, shuffle and review cards with spaced repetition.",
    icon: Shapes,
    group: "learn",
    accent: "from-fuchsia-500/15 to-fuchsia-500/5 text-fuchsia-600 dark:text-fuchsia-300",
  },
  {
    href: "/learn/notes",
    title: "Notes",
    description: "Chapter-linked notes with autosave, tags and search.",
    icon: NotebookPen,
    group: "learn",
    accent: "from-blue-500/15 to-blue-500/5 text-blue-600 dark:text-blue-300",
  },
  {
    href: "/learn/mind-maps",
    title: "Mind Map",
    description: "Break a chapter into branches, subtopics and concepts.",
    icon: Network,
    group: "learn",
    accent: "from-teal-500/15 to-teal-500/5 text-teal-600 dark:text-teal-300",
  },
  {
    href: "/learn/formulas",
    title: "Formula Revision",
    description: "Searchable formula sheets you can bookmark and mark revised.",
    icon: FlaskConical,
    group: "learn",
    accent: "from-cyan-500/15 to-cyan-500/5 text-cyan-600 dark:text-cyan-300",
  },
  {
    href: "/learn/revision",
    title: "Revision Queue",
    description: "Spaced repetition for chapters, concepts and mistakes.",
    icon: Repeat,
    group: "learn",
    accent: "from-lime-500/15 to-lime-500/5 text-lime-600 dark:text-lime-300",
  },
  {
    href: "/planner/timetable",
    title: "Timetable Builder",
    description: "Block out school, coaching, sleep and study across the week.",
    icon: CalendarClock,
    group: "plan",
    accent: "from-orange-500/15 to-orange-500/5 text-orange-600 dark:text-orange-300",
  },
  {
    href: "/planner/tasks",
    title: "Study To-Do List",
    description: "Prioritised tasks with due dates that surface on your dashboard.",
    icon: ListChecks,
    group: "plan",
    accent: "from-indigo-500/15 to-indigo-500/5 text-indigo-600 dark:text-indigo-300",
  },
  {
    href: "/planner/habits",
    title: "Habit Tracker",
    description: "Consistency streaks for study, revision and practice.",
    icon: TrendingUp,
    group: "plan",
    accent: "from-emerald-500/15 to-emerald-500/5 text-emerald-600 dark:text-emerald-300",
  },
  {
    href: "/planner/exams",
    title: "Exam Countdown",
    description: "Days, hours and minutes to every exam that matters.",
    icon: Hourglass,
    group: "plan",
    accent: "from-red-500/15 to-red-500/5 text-red-600 dark:text-red-300",
  },
  {
    href: "/planner/study-plan",
    title: "Study Plan",
    description: "A realistic plan generated from your weak areas and hours.",
    icon: Sparkles,
    group: "plan",
    accent: "from-purple-500/15 to-purple-500/5 text-purple-600 dark:text-purple-300",
  },
  {
    href: "/tools/pomodoro",
    title: "Pomodoro Timer",
    description: "Focus cycles that log study time to your analytics.",
    icon: Timer,
    group: "utility",
    accent: "from-rose-500/15 to-rose-500/5 text-rose-600 dark:text-rose-300",
  },
  {
    href: "/tools/stopwatch",
    title: "Stopwatch & Timer",
    description: "Laps, countdowns and drills for timed question practice.",
    icon: Hourglass,
    group: "utility",
    accent: "from-slate-500/15 to-slate-500/5 text-slate-600 dark:text-slate-300",
  },
  {
    href: "/tools/paper-timer",
    title: "Past Paper Timer",
    description: "Run a full paper under exam timing and save the attempt.",
    icon: CalendarClock,
    group: "utility",
    accent: "from-amber-500/15 to-amber-500/5 text-amber-600 dark:text-amber-300",
  },
  {
    href: "/tools/calculator",
    title: "Scientific Calculator",
    description: "Works offline — trig, logs, powers and memory.",
    icon: Calculator,
    group: "utility",
    accent: "from-sky-500/15 to-sky-500/5 text-sky-600 dark:text-sky-300",
  },
  {
    href: "/tools/grade-calculator",
    title: "Grade Calculator",
    description: "Weighted marks across subjects and tests.",
    icon: GraduationCap,
    group: "utility",
    accent: "from-teal-500/15 to-teal-500/5 text-teal-600 dark:text-teal-300",
  },
  {
    href: "/tools/reading-speed",
    title: "Reading Speed Test",
    description: "Measure comprehension speed for long paragraph questions.",
    icon: BookOpen,
    group: "utility",
    accent: "from-violet-500/15 to-violet-500/5 text-violet-600 dark:text-violet-300",
  },
  {
    href: "/analytics/chapters",
    title: "Weak Chapter Finder",
    description: "Ranked chapters by accuracy, speed and sample size.",
    icon: Bug,
    group: "practice",
    accent: "from-rose-500/15 to-rose-500/5 text-rose-600 dark:text-rose-300",
  },
  {
    href: "/analytics",
    title: "Performance Analyzer",
    description: "Trends, subject splits and where your marks leak.",
    icon: TrendingUp,
    group: "practice",
    accent: "from-indigo-500/15 to-indigo-500/5 text-indigo-600 dark:text-indigo-300",
  },
  {
    href: "/learn/tutor",
    title: "AI Tutor",
    description: "Ask doubts and get step-by-step explanations.",
    icon: Brain,
    group: "learn",
    accent: "from-fuchsia-500/15 to-fuchsia-500/5 text-fuchsia-600 dark:text-fuchsia-300",
  },
  {
    href: "/profile/achievements",
    title: "Milestones",
    description: "Badges for consistency and learning quality.",
    icon: Trophy,
    group: "utility",
    accent: "from-amber-500/15 to-amber-500/5 text-amber-600 dark:text-amber-300",
  },
];
