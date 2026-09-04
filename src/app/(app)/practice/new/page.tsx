import type { Metadata } from "next";
import { requireOnboardedUser } from "@/lib/auth/session";
import { getFilterTaxonomy } from "@/lib/queries/practice";
import { getQuestionCounts } from "@/lib/questions/service";
import { PageHeader } from "@/components/layout/page-header";
import { SessionBuilder } from "@/components/practice/session-builder";

export const metadata: Metadata = { title: "New practice session" };
export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function single(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value || undefined;
}

export default async function NewSessionPage({ searchParams }: { searchParams: SearchParams }) {
  await requireOnboardedUser();
  const params = await searchParams;

  const defaults = {
    mode: single(params.mode),
    strategy: single(params.strategy),
    exam: single(params.exam),
    subject: single(params.subject),
    chapter: single(params.chapter),
    difficulty: single(params.difficulty),
    type: single(params.type),
    count: single(params.count),
    minutes: single(params.minutes),
  };

  const [taxonomy, availableCount] = await Promise.all([
    getFilterTaxonomy(),
    getQuestionCounts({
      exam: defaults.exam,
      subject: defaults.subject,
      chapter: defaults.chapter,
      difficulty: defaults.difficulty,
      questionType: defaults.type,
    }),
  ]);

  return (
    <>
      <PageHeader
        eyebrow="Practice"
        title="Build a session"
        description="Choose how you want to practise. Everything is saved as you go, so you can stop and resume."
        backHref="/practice"
        backLabel="Practice"
      />
      <SessionBuilder taxonomy={taxonomy} defaults={defaults} availableCount={availableCount} />
    </>
  );
}
