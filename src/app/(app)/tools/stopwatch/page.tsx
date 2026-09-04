import type { Metadata } from "next";
import { requireOnboardedUser } from "@/lib/auth/session";
import { getTaxonomy } from "@/lib/questions/service";
import { PageHeader } from "@/components/layout/page-header";
import { Stopwatch } from "@/components/tools/stopwatch";

export const metadata: Metadata = { title: "Stopwatch" };
export const dynamic = "force-dynamic";

export default async function StopwatchPage() {
  await requireOnboardedUser();
  const taxonomy = await getTaxonomy();

  return (
    <>
      <PageHeader
        eyebrow="Tools"
        title="Stopwatch"
        description="Time anything — then log it as a study session so it counts in your analytics."
        backHref="/tools"
        backLabel="Tools"
      />
      <Stopwatch subjects={taxonomy.subjects.map((s) => ({ id: s.id, name: s.name }))} />
    </>
  );
}
