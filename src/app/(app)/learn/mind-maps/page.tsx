import type { Metadata } from "next";
import { requireOnboardedUser } from "@/lib/auth/session";
import { getMindMaps } from "@/lib/queries/learn";
import { getTaxonomy } from "@/lib/questions/service";
import { PageHeader } from "@/components/layout/page-header";
import { MindMapList } from "@/components/learn/mind-map-list";

export const metadata: Metadata = { title: "Mind maps" };
export const dynamic = "force-dynamic";

export default async function MindMapsPage() {
  const user = await requireOnboardedUser();
  const [maps, taxonomy] = await Promise.all([getMindMaps(user.id), getTaxonomy()]);

  return (
    <>
      <PageHeader
        eyebrow="Learn"
        title="Mind maps"
        description="Lay a chapter out as a tree — it exposes the gaps that re-reading hides."
        backHref="/learn"
        backLabel="Learn"
      />
      <MindMapList maps={maps} subjects={taxonomy.subjects.map((s) => ({ id: s.id, name: s.name }))} />
    </>
  );
}
