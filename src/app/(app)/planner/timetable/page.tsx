import type { Metadata } from "next";
import { requireOnboardedUser } from "@/lib/auth/session";
import { getTimetable } from "@/lib/queries/planner";
import { getTaxonomy } from "@/lib/questions/service";
import { PageHeader } from "@/components/layout/page-header";
import { TimetableGrid } from "@/components/planner/timetable-grid";

export const metadata: Metadata = { title: "Timetable" };
export const dynamic = "force-dynamic";

export default async function TimetablePage() {
  const user = await requireOnboardedUser();
  const [blocks, taxonomy] = await Promise.all([getTimetable(user.id), getTaxonomy()]);

  return (
    <>
      <PageHeader
        eyebrow="Planner"
        title="Weekly timetable"
        description="Block out school, coaching, sleep and study so the plan you make is one you can actually keep."
        backHref="/planner"
        backLabel="Planner"
      />
      <TimetableGrid blocks={blocks} subjects={taxonomy.subjects.map((s) => ({ id: s.id, name: s.name }))} />
    </>
  );
}
