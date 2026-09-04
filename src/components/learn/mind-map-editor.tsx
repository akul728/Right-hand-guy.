"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Modal, ConfirmDialog } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { deleteMindMapNode, saveMindMapNode } from "@/lib/actions/learn";
import { cn } from "@/lib/utils/cn";

export type MapNode = {
  id: string;
  parentId: string | null;
  label: string;
  note: string | null;
  color: string;
};

const COLORS = [
  { value: "indigo", className: "bg-indigo-500" },
  { value: "sky", className: "bg-sky-500" },
  { value: "emerald", className: "bg-emerald-500" },
  { value: "amber", className: "bg-amber-500" },
  { value: "rose", className: "bg-rose-500" },
  { value: "violet", className: "bg-violet-500" },
];

const colorClass: Record<string, string> = {
  indigo: "border-indigo-300 bg-indigo-50 dark:border-indigo-500/40 dark:bg-indigo-500/10",
  sky: "border-sky-300 bg-sky-50 dark:border-sky-500/40 dark:bg-sky-500/10",
  emerald: "border-emerald-300 bg-emerald-50 dark:border-emerald-500/40 dark:bg-emerald-500/10",
  amber: "border-amber-300 bg-amber-50 dark:border-amber-500/40 dark:bg-amber-500/10",
  rose: "border-rose-300 bg-rose-50 dark:border-rose-500/40 dark:bg-rose-500/10",
  violet: "border-violet-300 bg-violet-50 dark:border-violet-500/40 dark:bg-violet-500/10",
};

export function MindMapEditor({ mapId, nodes }: { mapId: string; nodes: MapNode[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [editing, setEditing] = React.useState<{ node?: MapNode; parentId: string | null } | null>(null);
  const [confirmDelete, setConfirmDelete] = React.useState<MapNode | null>(null);

  const roots = nodes.filter((node) => !node.parentId);
  const childrenOf = (id: string) => nodes.filter((node) => node.parentId === id);

  const remove = async (node: MapNode) => {
    const result = await deleteMindMapNode(mapId, node.id);
    setConfirmDelete(null);
    if (!result.ok) toast({ title: result.error, tone: "error" });
    else {
      toast({ title: "Branch removed" });
      router.refresh();
    }
  };

  const renderNode = (node: MapNode, depth: number): React.ReactNode => {
    const children = childrenOf(node.id);
    return (
      <li key={node.id} className={cn(depth > 0 && "ml-4 border-l border-line pl-4 sm:ml-6 sm:pl-6")}>
        <div
          className={cn(
            "group relative my-1.5 rounded-xl border p-3 transition-colors",
            colorClass[node.color] ?? colorClass.indigo,
          )}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-fg">{node.label}</p>
              {node.note ? <p className="mt-1 whitespace-pre-line text-xs text-fg-muted">{node.note}</p> : null}
            </div>
            <div className="flex shrink-0 gap-0.5 opacity-70 transition-opacity group-hover:opacity-100">
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Add child branch"
                onClick={() => setEditing({ parentId: node.id })}
              >
                <Plus className="h-3.5 w-3.5" />
              </Button>
              <Button variant="ghost" size="icon-sm" aria-label="Edit branch" onClick={() => setEditing({ node, parentId: node.parentId })}>
                <Pencil className="h-3.5 w-3.5" />
              </Button>
              {depth > 0 ? (
                <Button variant="ghost" size="icon-sm" aria-label="Delete branch" onClick={() => setConfirmDelete(node)}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              ) : null}
            </div>
          </div>
        </div>
        {children.length > 0 ? <ul>{children.map((child) => renderNode(child, depth + 1))}</ul> : null}
      </li>
    );
  };

  return (
    <>
      <Card className="p-4 sm:p-5">
        {roots.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-sm text-fg-muted">This map has no root node yet.</p>
            <Button className="mt-3" onClick={() => setEditing({ parentId: null })}>
              <Plus className="h-4 w-4" /> Add root
            </Button>
          </div>
        ) : (
          <ul>{roots.map((root) => renderNode(root, 0))}</ul>
        )}
      </Card>

      <p className="mt-3 flex items-center gap-1.5 text-xs text-fg-subtle">
        <ChevronRight className="h-3.5 w-3.5" aria-hidden />
        Tip: add a branch for each sub-topic, then a leaf for the formula or trick you keep forgetting.
      </p>

      <NodeModal
        state={editing}
        mapId={mapId}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          router.refresh();
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => confirmDelete && void remove(confirmDelete)}
        destructive
        title="Delete this branch?"
        confirmLabel="Delete"
        message="Everything nested under it is removed too."
      />
    </>
  );
}

function NodeModal({
  state,
  mapId,
  onClose,
  onSaved,
}: {
  state: { node?: MapNode; parentId: string | null } | null;
  mapId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { toast } = useToast();
  const [label, setLabel] = React.useState("");
  const [note, setNote] = React.useState("");
  const [color, setColor] = React.useState("indigo");
  const [pending, setPending] = React.useState(false);

  React.useEffect(() => {
    setLabel(state?.node?.label ?? "");
    setNote(state?.node?.note ?? "");
    setColor(state?.node?.color ?? "indigo");
  }, [state]);

  const save = async () => {
    if (!state) return;
    setPending(true);
    const result = await saveMindMapNode({
      mapId,
      id: state.node?.id,
      parentId: state.node ? state.node.parentId : state.parentId,
      label,
      note,
      color,
    });
    setPending(false);
    if (!result.ok) toast({ title: result.error, tone: "error" });
    else {
      toast({ title: result.message ?? "Saved" });
      onSaved();
    }
  };

  return (
    <Modal
      open={state !== null}
      onClose={onClose}
      title={state?.node ? "Edit branch" : "New branch"}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => void save()} loading={pending} disabled={!label.trim()}>
            Save
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Label">
          <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Conservation of momentum" />
        </Field>
        <Field label="Note" hint="Optional detail, formula or reminder">
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} />
        </Field>
        <div>
          <p className="mb-1.5 text-sm font-medium">Colour</p>
          <div className="flex gap-2">
            {COLORS.map((item) => (
              <button
                key={item.value}
                type="button"
                aria-label={item.value}
                aria-pressed={color === item.value}
                onClick={() => setColor(item.value)}
                className={cn(
                  "h-7 w-7 rounded-full ring-offset-2 ring-offset-[var(--surface)] transition-all",
                  item.className,
                  color === item.value && "ring-2 ring-[var(--ring)]",
                )}
              />
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}
