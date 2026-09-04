import type { Metadata } from "next";
import { requireOnboardedUser } from "@/lib/auth/session";
import { getTaxonomy } from "@/lib/questions/service";
import { PageHeader } from "@/components/layout/page-header";
import { QuizLauncher, type QuizPreset } from "@/components/practice/quiz-launcher";

export const metadata: Metadata = { title: "Quick quiz" };
export const dynamic = "force-dynamic";

const presets: QuizPreset[] = [
  {
    id: "five-minute",
    label: "Five-minute quiz",
    description: "Five mixed questions. Perfect for a short gap between classes.",
    count: 5,
    minutes: 5,
  },
  {
    id: "warmup",
    label: "Warm-up",
    description: "Ten easy questions to get your head into study mode.",
    difficulty: "easy",
    count: 10,
    minutes: 10,
  },
  {
    id: "challenge",
    label: "Challenge",
    description: "Ten hard questions. Expect to struggle — that is the point.",
    difficulty: "hard",
    count: 10,
    minutes: 20,
  },
  {
    id: "fresh",
    label: "Fresh questions",
    description: "Only questions you have never attempted before.",
    strategy: "unattempted",
    count: 10,
    minutes: 12,
  },
  {
    id: "weak-areas",
    label: "Weak areas",
    description: "Drawn from the chapters your own data says are weakest.",
    strategy: "weak",
    count: 10,
    minutes: 15,
  },
  {
    id: "mistake-rerun",
    label: "Mistake re-run",
    description: "Questions from your mistake book, to check they are genuinely fixed.",
    strategy: "mistakes",
    count: 10,
    minutes: 15,
  },
];

export default async function QuizPage() {
  await requireOnboardedUser();
  const taxonomy = await getTaxonomy();

  return (
    <>
      <PageHeader
        eyebrow="Practice"
        title="Quick quiz"
        description="Short, timed, low-commitment. Pick one and go."
        backHref="/practice"
        backLabel="Practice"
      />
      <QuizLauncher
        presets={presets}
        subjects={taxonomy.subjects.map((subject) => ({ code: subject.code, name: subject.name }))}
      />
    </>
  );
}
