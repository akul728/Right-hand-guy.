import type { Metadata } from "next";
import { requireOnboardedUser } from "@/lib/auth/session";
import { getNotes } from "@/lib/queries/learn";
import { getTaxonomy } from "@/lib/questions/service";
import { PageHeader } from "@/components/layout/page-header";
import { NotesWorkspace } from "@/components/learn/notes-workspace";

export const metadata: Metadata = { title: "Notes" };
export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function single(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function NotesPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireOnboardedUser();
  const params = await searchParams;

  const [notes, taxonomy] = await Promise.all([getNotes(user.id), getTaxonomy()]);

  return (
    <>
      <PageHeader
        eyebrow="Learn"
        title="Notes"
        description="Short, searchable notes in your own words — linked to the chapter they belong to."
        backHref="/learn"
        backLabel="Learn"
      />
      <NotesWorkspace
        notes={notes.map((note) => ({ ...note, tags: note.tags ?? [] }))}
        taxonomy={{
          subjects: taxonomy.subjects.map((s) => ({ id: s.id, name: s.name, code: s.code })),
          chapters: taxonomy.chapters.map((c) => ({ id: c.id, name: c.name, subjectId: c.subjectId })),
        }}
        initialNoteId={single(params.note)}
        startNew={single(params.new) === "1"}
        defaults={{ subjectId: single(params.subject) ?? null, chapterId: single(params.chapter) ?? null }}
      />
    </>
  );
}
