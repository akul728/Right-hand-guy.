import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { requireOnboardedUser } from "@/lib/auth/session";
import { getMindMap } from "@/lib/queries/learn";
import { PageHeader } from "@/components/layout/page-header";
import { MindMapEditor } from "@/components/learn/mind-map-editor";
import { relativeTime } from "@/lib/utils/format";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Mind map" };

export default async function MindMapPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireOnboardedUser();
  const { id } = await params;

  const data = await getMindMap(user.id, id);
  if (!data) notFound();

  return (
    <>
      <PageHeader
        eyebrow={data.map.subjectName ?? "Mind map"}
        title={data.map.title}
        description={`${data.nodes.length} branches · updated ${relativeTime(data.map.updatedAt)}`}
        backHref="/learn/mind-maps"
        backLabel="Mind maps"
      />
      <MindMapEditor
        mapId={data.map.id}
        nodes={data.nodes.map((node) => ({
          id: node.id,
          parentId: node.parentId,
          label: node.label,
          note: node.note,
          color: node.color,
        }))}
      />
    </>
  );
}
