"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Network, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Select } from "@/components/ui/input";
import { Modal, ConfirmDialog } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { createMindMap, deleteMindMap } from "@/lib/actions/learn";
import { relativeTime } from "@/lib/utils/format";

export type MapRow = {
  id: string;
  title: string;
  updatedAt: Date | string;
  subjectName: string | null;
  subjectCode: string | null;
  nodeCount: number;
};

export function MindMapList({ maps, subjects }: { maps: MapRow[]; subjects: { id: string; name: string }[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [open, setOpen] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [subjectId, setSubjectId] = React.useState("");
  const [pending, setPending] = React.useState(false);
  const [confirm, setConfirm] = React.useState<MapRow | null>(null);

  const create = async () => {
    setPending(true);
    const result = await createMindMap(title, subjectId || null);
    setPending(false);
    if (!result.ok) {
      toast({ title: result.error, tone: "error" });
      return;
    }
    setOpen(false);
    setTitle("");
    router.push(`/learn/mind-maps/${result.data.id}`);
  };

  const remove = async (map: MapRow) => {
    const result = await deleteMindMap(map.id);
    setConfirm(null);
    if (!result.ok) toast({ title: result.error, tone: "error" });
    else {
      toast({ title: "Mind map deleted" });
      router.refresh();
    }
  };

  return (
    <>
      <div className="mb-5 flex justify-end">
        <Button onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" /> New mind map
        </Button>
      </div>

      {maps.length === 0 ? (
        <EmptyState
          icon={Network}
          title="No mind maps yet"
          description="A mind map is the fastest way to see whether you actually understand how a chapter hangs together."
          action={
            <Button onClick={() => setOpen(true)}>
              <Plus className="h-4 w-4" /> Create one
            </Button>
          }
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {maps.map((map) => (
            <Card key={map.id} className="group p-4">
              <div className="flex items-start justify-between gap-2">
                <Link href={`/learn/mind-maps/${map.id}`} className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-fg group-hover:text-brand">{map.title}</p>
                  <p className="mt-1 text-xs text-fg-muted">
                    {map.nodeCount} branches · updated {relativeTime(map.updatedAt)}
                  </p>
                  {map.subjectName ? (
                    <Badge tone="neutral" className="mt-2">
                      {map.subjectName}
                    </Badge>
                  ) : null}
                </Link>
                <Button variant="ghost" size="icon-sm" aria-label="Delete mind map" onClick={() => setConfirm(map)}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="New mind map"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void create()} loading={pending} disabled={!title.trim()}>
              Create
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Title">
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Thermodynamics overview" />
          </Field>
          <Field label="Subject">
            <Select value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
              <option value="">No subject</option>
              {subjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        onConfirm={() => confirm && void remove(confirm)}
        destructive
        title="Delete this mind map?"
        confirmLabel="Delete"
        message="All of its branches are deleted too."
      />
    </>
  );
}
