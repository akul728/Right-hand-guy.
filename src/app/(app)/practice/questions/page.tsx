import Link from "next/link";
import type { Metadata } from "next";
import { Info, Layers, Play } from "lucide-react";
import { requireOnboardedUser } from "@/lib/auth/session";
import { listQuestions, type QuestionFilters } from "@/lib/questions/service";
import { getFilterTaxonomy } from "@/lib/queries/practice";
import { getBankStats } from "@/lib/questions/service";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import { QuestionFilterBar } from "@/components/practice/question-filters";
import { Pagination, QuestionRow } from "@/components/practice/question-list";

export const metadata: Metadata = { title: "Question bank" };
export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function single(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value || undefined;
}

export default async function QuestionsPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireOnboardedUser();
  const params = await searchParams;

  const filters: QuestionFilters = {
    exam: single(params.exam),
    subject: single(params.subject),
    chapter: single(params.chapter),
    difficulty: single(params.difficulty),
    questionType: single(params.type),
    sourceType: single(params.source),
    search: single(params.q),
    year: single(params.year) ? Number(single(params.year)) : undefined,
  };
  const page = Math.max(1, Number(single(params.page) ?? 1) || 1);

  const [taxonomy, result, bank] = await Promise.all([
    getFilterTaxonomy(),
    listQuestions({ filters, userId: user.id, page, pageSize: 20 }),
    getBankStats(),
  ]);

  const practiceHref = (() => {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries({
      exam: filters.exam,
      subject: filters.subject,
      chapter: filters.chapter,
      difficulty: filters.difficulty,
      type: filters.questionType,
    })) {
      if (value) search.set(key, value);
    }
    search.set("count", "10");
    return `/practice/new?${search.toString()}`;
  })();

  return (
    <>
      <PageHeader
        eyebrow="Practice"
        title="Question bank"
        description="Browse everything in your bank, filter it down, then practise exactly that slice."
        backHref="/practice"
        backLabel="Practice"
        actions={
          <Link href={practiceHref} className={buttonStyles({ variant: "primary" })}>
            <Play className="h-4 w-4" /> Practise these filters
          </Link>
        }
      />

      {bank.pyq === 0 ? (
        <Card className="mb-5 flex items-start gap-3 border-amber-200 bg-amber-50/60 p-4 dark:border-amber-500/30 dark:bg-amber-500/5">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden />
          <p className="text-xs leading-relaxed text-amber-900 dark:text-amber-200">
            <strong>No official previous-year dataset has been imported yet.</strong> Everything here is either a
            clearly marked demo question written for this app, or a question you imported yourself. Nothing is scraped
            from copyrighted material, and nothing demo is ever labelled as a real PYQ. Add a licensed dataset from{" "}
            <Link href="/admin/questions" className="font-medium underline">
              Admin → Questions
            </Link>
            .
          </p>
        </Card>
      ) : null}

      <QuestionFilterBar taxonomy={taxonomy} resultCount={result.total} />

      {result.items.length === 0 ? (
        <EmptyState
          icon={Layers}
          title="No questions match these filters"
          description="Try clearing a filter or widening the difficulty. If your bank is empty, import a dataset first."
          actionLabel="Clear filters"
          actionHref="/practice/questions"
        />
      ) : (
        <>
          <Card className="overflow-hidden">
            <ul>
              {result.items.map((question) => (
                <QuestionRow key={question.id} question={question} />
              ))}
            </ul>
          </Card>
          <Pagination page={result.page} pageSize={result.pageSize} total={result.total} />
        </>
      )}
    </>
  );
}
