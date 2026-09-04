import type { Metadata } from "next";
import { requireOnboardedUser } from "@/lib/auth/session";
import { getTaskCounts, getTasks } from "@/lib/queries/planner";
import { getTaxonomy } from "@/lib/questions/service";
import { PageHeader } from "@/components/layout/page-header";
import { TaskBoard } from "@/components/planner/task-board";

export const metadata: Metadata = { title: "To-do" };
export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function single(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function TasksPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireOnboardedUser();
  const params = await searchParams;
  const filter = single(params.filter) ?? "open";

  const [tasks, counts, taxonomy] = await Promise.all([
    getTasks(user.id, filter),
    getTaskCounts(user.id),
    getTaxonomy(),
  ]);

  return (
    <>
      <PageHeader
        eyebrow="Planner"
        title="To-do"
        description="Small, finishable jobs. Anything the app suggests lands here with a link straight to the activity."
        backHref="/planner"
        backLabel="Planner"
      />
      <TaskBoard
        tasks={tasks}
        counts={counts}
        filter={filter}
        openNew={single(params.new) === "1"}
        taxonomy={{
          subjects: taxonomy.subjects.map((s) => ({ id: s.id, name: s.name })),
          chapters: taxonomy.chapters.map((c) => ({ id: c.id, name: c.name, subjectId: c.subjectId })),
        }}
      />
    </>
  );
}
