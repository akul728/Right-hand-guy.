import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { FlaskConical, NotebookPen, Play, Sparkles, Target } from "lucide-react";
import { requireOnboardedUser } from "@/lib/auth/session";
import { getChapterDetail } from "@/lib/queries/learn";
import { PageHeader } from "@/components/layout/page-header";
import { Card, SectionHeading } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { AddToRevisionButton } from "@/components/learn/add-to-revision-button";
import { relativeTime } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";
import { subjectTheme } from "@/lib/config";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ subject: string; chapter: string }>;
}): Promise<Metadata> {
  const { chapter } = await params;
  const title = chapter.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  return { title };
}

export default async function ChapterPage({
  params,
}: {
  params: Promise<{ subject: string; chapter: string }>;
}) {
  const user = await requireOnboardedUser();
  const { subject, chapter: chapterSlug } = await params;

  const data = await getChapterDetail(user.id, subject, chapterSlug);
  if (!data) notFound();

  const { chapter, topics, formulas, notes, stats, questionCount } = data;
  const theme = subjectTheme(chapter.subjectCode);

  return (
    <>
      <PageHeader
        eyebrow={chapter.subjectName}
        title={chapter.name}
        description={`Class ${chapter.classLevel}${chapter.weightage ? ` · roughly ${chapter.weightage}% of the paper` : ""}`}
        backHref={`/learn/concepts?subject=${chapter.subjectCode}`}
        backLabel="Concepts"
        actions={
          <>
            <AddToRevisionButton title={chapter.name} subjectId={chapter.subjectId} chapterId={chapter.id} />
            <Link href={`/practice/new?chapter=${chapter.id}&count=10`} className={buttonStyles({ variant: "primary" })}>
              <Play className="h-4 w-4" /> Practise this chapter
            </Link>
          </>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <div className="space-y-5">
          <Card className="p-5">
            <SectionHeading title="Topics in this chapter" className="mb-3" />
            {topics.length === 0 ? (
              <p className="text-sm text-fg-muted">No topics have been added for this chapter yet.</p>
            ) : (
              <ul className="grid gap-2 sm:grid-cols-2">
                {topics.map((topic) => (
                  <li key={topic.id}>
                    <Link
                      href={`/practice/new?chapter=${chapter.id}&topic=${topic.id}&count=10`}
                      className="flex items-center justify-between gap-2 rounded-xl border border-line p-3 text-sm transition-colors hover:border-line-strong hover:bg-surface-2"
                    >
                      <span>{topic.name}</span>
                      <Play className="h-3.5 w-3.5 text-fg-subtle" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-5">
            <SectionHeading
              title="Key formulas"
              description="From the formula bank, filtered to this chapter."
              className="mb-3"
            />
            {formulas.length === 0 ? (
              <p className="text-sm text-fg-muted">
                No formulas stored for this chapter yet. You can add them through the admin import.
              </p>
            ) : (
              <ul className="space-y-2">
                {formulas.map((formula) => (
                  <li key={formula.id} className="rounded-xl border border-line p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-medium">{formula.title}</p>
                      {formula.topic ? <Badge tone="neutral">{formula.topic}</Badge> : null}
                    </div>
                    <p className="mt-1.5 rounded-lg bg-surface-2 px-3 py-2 font-mono text-sm text-fg">
                      {formula.expression}
                    </p>
                    {formula.description ? (
                      <p className="mt-1.5 text-xs text-fg-muted">{formula.description}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
            <Link
              href={`/learn/formulas?subject=${chapter.subjectCode}`}
              className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline"
            >
              <FlaskConical className="h-4 w-4" aria-hidden /> Full formula sheet
            </Link>
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between">
              <SectionHeading title="Your notes on this chapter" className="mb-0" />
              <Link
                href={`/learn/notes?new=1&chapter=${chapter.id}&subject=${chapter.subjectId}`}
                className={buttonStyles({ variant: "outline", size: "sm" })}
              >
                <NotebookPen className="h-4 w-4" /> New note
              </Link>
            </div>
            {notes.length === 0 ? (
              <p className="mt-3 text-sm text-fg-muted">Nothing written down yet for {chapter.name}.</p>
            ) : (
              <ul className="mt-3 space-y-1.5">
                {notes.map((note) => (
                  <li key={note.id}>
                    <Link
                      href={`/learn/notes?note=${note.id}`}
                      className="flex items-center justify-between gap-2 rounded-lg border border-line p-2.5 text-sm transition-colors hover:bg-surface-2"
                    >
                      <span className="truncate">{note.title}</span>
                      <span className="shrink-0 text-xs text-fg-subtle">{relativeTime(note.updatedAt)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="p-5">
            <SectionHeading title="How you are doing" className="mb-3" />
            {stats.attempts === 0 ? (
              <p className="text-sm text-fg-muted">
                You have not attempted any questions from this chapter yet, so there is nothing to report. Solve a few
                and real numbers will appear here.
              </p>
            ) : (
              <dl className="space-y-2.5 text-sm">
                <div className="flex items-center justify-between">
                  <dt className="text-fg-muted">Attempts</dt>
                  <dd className="font-semibold tabular-nums">{stats.attempts}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-fg-muted">Accuracy</dt>
                  <dd className="font-semibold tabular-nums">{stats.accuracy}%</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-fg-muted">Average time</dt>
                  <dd className="font-semibold tabular-nums">{stats.avgTime}s</dd>
                </div>
                {stats.attempts < 8 ? (
                  <p className="rounded-lg bg-surface-2 p-2.5 text-xs text-fg-muted">
                    Only {stats.attempts} attempts — too few to judge this chapter reliably. Aim for at least 8.
                  </p>
                ) : null}
              </dl>
            )}
            <div className={cn("mt-4 h-1.5 overflow-hidden rounded-full bg-surface-3")}>
              <div
                className={cn("h-full rounded-full", theme.bar)}
                style={{ width: `${Math.round(stats.accuracy ?? 0)}%` }}
              />
            </div>
          </Card>

          <Card className="p-5">
            <SectionHeading title="Do something with it" className="mb-3" />
            <div className="space-y-2">
              <Link
                href={`/practice/new?chapter=${chapter.id}&difficulty=easy&count=10`}
                className="flex items-center gap-2 rounded-xl border border-line p-3 text-sm transition-colors hover:bg-surface-2"
              >
                <Target className="h-4 w-4 text-fg-subtle" aria-hidden /> 10 easy questions
              </Link>
              <Link
                href={`/practice/new?chapter=${chapter.id}&difficulty=hard&count=10&mode=timed&minutes=20`}
                className="flex items-center gap-2 rounded-xl border border-line p-3 text-sm transition-colors hover:bg-surface-2"
              >
                <Target className="h-4 w-4 text-fg-subtle" aria-hidden /> Hard, timed drill
              </Link>
              <Link
                href={`/learn/tutor?topic=${encodeURIComponent(chapter.name)}`}
                className="flex items-center gap-2 rounded-xl border border-line p-3 text-sm transition-colors hover:bg-surface-2"
              >
                <Sparkles className="h-4 w-4 text-fg-subtle" aria-hidden /> Explain this chapter
              </Link>
            </div>
            <p className="mt-3 text-xs text-fg-subtle">{questionCount} questions available in your bank.</p>
          </Card>
        </div>
      </div>
    </>
  );
}
