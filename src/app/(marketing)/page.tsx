import Link from "next/link";
import type { Metadata } from "next";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Brain,
  Bug,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  LineChart,
  ListChecks,
  Repeat,
  Shapes,
  Sparkles,
  Target,
  Timer,
} from "lucide-react";
import { buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { appConfig } from "@/lib/config";
import { getCurrentUser } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: `${appConfig.name} — ${appConfig.tagline}`,
  description: appConfig.description,
};

export const dynamic = "force-dynamic";

const pillars = [
  {
    icon: Target,
    title: "Practice",
    text: "PYQ-style engine with exam, chapter, topic and difficulty filters. Practice, timed and test modes. Every attempt is stored.",
    points: ["Question bank + filters", "Timed & test modes", "Bookmarks and reports"],
  },
  {
    icon: BookOpen,
    title: "Learn",
    text: "Notes, flashcards, mind maps, formula sheets and a concept explainer that all link back to your syllabus.",
    points: ["Chapter-linked notes", "Spaced-repetition cards", "Formula revision"],
  },
  {
    icon: CalendarClock,
    title: "Plan",
    text: "A weekly timetable, prioritised to-dos, habit streaks and exam countdowns that feed your dashboard.",
    points: ["Timetable builder", "Today's plan", "Habit tracker"],
  },
  {
    icon: BarChart3,
    title: "Analyze",
    text: "Accuracy, speed, chapter strength and mistake types computed from your real attempts — never demo numbers.",
    points: ["Chapter analytics", "Mistake breakdown", "Trend charts"],
  },
];

const features = [
  { icon: ClipboardList, title: "Mock test engine", text: "Exam-pattern tests with navigator, review flags and autosave." },
  { icon: Bug, title: "Mistake book", text: "Every wrong answer tagged by why you got it wrong." },
  { icon: Repeat, title: "Revision engine", text: "SM-2 style scheduling for chapters, concepts and mistakes." },
  { icon: Brain, title: "Concept explainer", text: "Structured explanations with formulas, pitfalls and recap." },
  { icon: Shapes, title: "Flashcards", text: "Create, shuffle, flip and grade — cards resurface when due." },
  { icon: ListChecks, title: "Study to-do", text: "Priorities and durations that show up on your dashboard." },
  { icon: Timer, title: "Pomodoro & timers", text: "Focus cycles log real study minutes into analytics." },
  { icon: LineChart, title: "Recommendations", text: "One clear next action, derived from your own data." },
];

const loop = ["Learn", "Practice", "Track", "Analyze", "Find weak spots", "Revise", "Practice again"];

export default async function LandingPage() {
  const user = await getCurrentUser();
  const primaryHref = user ? "/dashboard" : "/signup";
  const primaryLabel = user ? "Open your dashboard" : "Start preparing";

  return (
    <div className="min-h-screen bg-bg">
      {/* Nav */}
      <header className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur-lg">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Link href="/" className="flex items-center gap-2.5 font-semibold">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-white">
              <Sparkles className="h-4 w-4" aria-hidden />
            </span>
            {appConfig.name}
          </Link>
          <nav className="hidden items-center gap-7 text-sm text-fg-muted md:flex" aria-label="Sections">
            <a href="#pillars" className="transition-colors hover:text-fg">Product</a>
            <a href="#features" className="transition-colors hover:text-fg">Features</a>
            <a href="#loop" className="transition-colors hover:text-fg">How it works</a>
          </nav>
          <div className="flex items-center gap-2">
            {user ? null : (
              <Link href="/login" className={buttonStyles({ variant: "ghost", size: "sm" })}>
                Sign in
              </Link>
            )}
            <Link href={primaryHref} className={buttonStyles({ size: "sm" })}>
              {user ? "Dashboard" : "Get started"}
            </Link>
          </div>
        </div>
      </header>

      <main id="main">
        {/* Hero */}
        <section className="relative overflow-hidden px-5 pb-20 pt-16 sm:pt-24">
          <div
            aria-hidden
            className="pointer-events-none absolute left-1/2 top-0 h-[420px] w-[820px] -translate-x-1/2 rounded-full bg-brand/10 blur-3xl"
          />
          <div className="relative mx-auto max-w-3xl text-center">
            <Badge tone="brand" className="mb-5">
              <Sparkles className="h-3 w-3" /> Built for JEE Main &amp; Advanced aspirants
            </Badge>
            <h1 className="text-balance text-4xl font-semibold leading-[1.08] tracking-tight sm:text-6xl">
              Your JEE preparation. One place.
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-balance text-base text-fg-muted sm:text-lg">
              Practice, revise, plan and understand your preparation from one intelligent workspace — where every
              question you attempt makes the next recommendation smarter.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link href={primaryHref} className={buttonStyles({ size: "lg" })}>
                {primaryLabel} <ArrowRight className="h-4 w-4" />
              </Link>
              <a href="#pillars" className={buttonStyles({ variant: "outline", size: "lg" })}>
                Explore features
              </a>
            </div>
            <p className="mt-4 text-xs text-fg-subtle">
              Free to use · Works offline as an installable app · Your data stays in your workspace
            </p>
          </div>

          {/* Product preview */}
          <div className="relative mx-auto mt-14 max-w-5xl">
            <Card className="overflow-hidden p-0">
              <div className="flex items-center gap-2 border-b border-line bg-surface-2 px-4 py-3">
                <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                <span className="ml-3 text-xs text-fg-subtle">Dashboard · Day 147 of preparation</span>
              </div>
              <div className="grid gap-4 p-5 sm:grid-cols-3">
                <div className="rounded-xl border border-line bg-surface-2/60 p-4">
                  <p className="text-xs uppercase tracking-wide text-fg-subtle">Recommended next</p>
                  <p className="mt-2 text-sm font-semibold">20 medium Physics questions — Electrostatics</p>
                  <p className="mt-1 text-xs text-fg-muted">Accuracy 61% across 47 attempts</p>
                  <span className={buttonStyles({ size: "xs", className: "mt-3" })}>Start session</span>
                </div>
                <div className="rounded-xl border border-line bg-surface-2/60 p-4">
                  <p className="text-xs uppercase tracking-wide text-fg-subtle">Today</p>
                  <ul className="mt-2 space-y-2 text-sm">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-500" /> 25 PYQs · Physics
                    </li>
                    <li className="flex items-center gap-2 text-fg-muted">
                      <span className="h-4 w-4 rounded-full border border-line-strong" /> Revise Chemical Bonding
                    </li>
                    <li className="flex items-center gap-2 text-fg-muted">
                      <span className="h-4 w-4 rounded-full border border-line-strong" /> 20 Integration questions
                    </li>
                  </ul>
                </div>
                <div className="rounded-xl border border-line bg-surface-2/60 p-4">
                  <p className="text-xs uppercase tracking-wide text-fg-subtle">Weak areas</p>
                  <ul className="mt-2 space-y-2.5 text-sm">
                    {[
                      { name: "Integration", value: 58 },
                      { name: "Electrostatics", value: 61 },
                      { name: "Organic Chemistry", value: 64 },
                    ].map((row) => (
                      <li key={row.name}>
                        <div className="flex justify-between text-xs">
                          <span>{row.name}</span>
                          <span className="font-semibold">{row.value}%</span>
                        </div>
                        <div className="mt-1 h-1.5 rounded-full bg-surface-3">
                          <div className="h-full rounded-full bg-brand" style={{ width: `${row.value}%` }} />
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </Card>
            <p className="mt-3 text-center text-xs text-fg-subtle">Illustrative dashboard preview with sample data.</p>
          </div>
        </section>

        {/* Pillars */}
        <section id="pillars" className="border-t border-line bg-surface/40 px-5 py-20">
          <div className="mx-auto max-w-6xl">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl font-semibold tracking-tight">Not 25 random tools. One system.</h2>
              <p className="mt-3 text-fg-muted">
                Each part of the app writes to the same student record, so your analytics, revision queue and study
                plan always reflect what you actually did.
              </p>
            </div>
            <div className="mt-12 grid gap-4 md:grid-cols-2">
              {pillars.map((pillar) => (
                <Card key={pillar.title} className="p-6">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-soft text-brand">
                    <pillar.icon className="h-5 w-5" aria-hidden />
                  </span>
                  <h3 className="mt-4 text-lg font-semibold">{pillar.title}</h3>
                  <p className="mt-1.5 text-sm text-fg-muted">{pillar.text}</p>
                  <ul className="mt-4 space-y-1.5">
                    {pillar.points.map((point) => (
                      <li key={point} className="flex items-center gap-2 text-sm text-fg-muted">
                        <CheckCircle2 className="h-4 w-4 text-emerald-500" aria-hidden /> {point}
                      </li>
                    ))}
                  </ul>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Loop */}
        <section id="loop" className="px-5 py-20">
          <div className="mx-auto max-w-4xl text-center">
            <h2 className="text-3xl font-semibold tracking-tight">The preparation loop</h2>
            <p className="mt-3 text-fg-muted">
              Attempts feed analytics. Analytics surface weak topics. Weak topics enter your revision queue. The queue
              becomes tasks. Tasks become study sessions. Sessions feed analytics again.
            </p>
            <div className="mt-10 flex flex-wrap items-center justify-center gap-2">
              {loop.map((step, index) => (
                <span key={step} className="flex items-center gap-2">
                  <span className="rounded-full border border-line bg-surface px-4 py-2 text-sm font-medium">
                    {step}
                  </span>
                  {index < loop.length - 1 ? <ArrowRight className="h-4 w-4 text-fg-subtle" aria-hidden /> : null}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="border-t border-line bg-surface/40 px-5 py-20">
          <div className="mx-auto max-w-6xl">
            <h2 className="text-3xl font-semibold tracking-tight">Everything a serious aspirant needs</h2>
            <p className="mt-3 max-w-2xl text-fg-muted">
              No dead buttons and no &ldquo;coming soon&rdquo; placeholders — each of these is a working part of the app.
            </p>
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {features.map((feature) => (
                <Card key={feature.title} interactive className="p-5">
                  <feature.icon className="h-5 w-5 text-brand" aria-hidden />
                  <h3 className="mt-3 text-sm font-semibold">{feature.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-fg-muted">{feature.text}</p>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Content honesty */}
        <section className="px-5 py-16">
          <div className="mx-auto max-w-3xl rounded-2xl border border-line bg-surface p-6 text-center">
            <h2 className="text-lg font-semibold">About the question bank</h2>
            <p className="mt-2 text-sm text-fg-muted">
              The app ships with original demo questions written for practice and clearly labelled as such. It never
              presents generated content as official previous-year questions. Bring your own licensed PYQ dataset and
              import it as CSV or JSON from the admin panel.
            </p>
          </div>
        </section>

        {/* CTA */}
        <section className="px-5 pb-24">
          <div className="mx-auto max-w-4xl overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 to-violet-600 px-6 py-14 text-center text-white">
            <h2 className="text-3xl font-semibold tracking-tight">Start with your next study session</h2>
            <p className="mx-auto mt-3 max-w-xl text-white/80">
              Set up in a minute, practise today, and watch the system learn what you should do next.
            </p>
            <Link
              href={primaryHref}
              className="mt-7 inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-semibold text-indigo-700 transition-transform hover:-translate-y-0.5"
            >
              {primaryLabel} <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-line px-5 py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 text-sm text-fg-subtle">
          <p>© {new Date().getFullYear()} {appConfig.name}. Built for students, not for streak-farming.</p>
          <div className="flex gap-5">
            <Link href="/login" className="hover:text-fg">Sign in</Link>
            <Link href="/signup" className="hover:text-fg">Create account</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
