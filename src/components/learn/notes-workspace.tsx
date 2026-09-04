"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Pin, Plus, Save, Search, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input, Select, Textarea } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { deleteNote, saveNote, toggleNotePin } from "@/lib/actions/learn";
import { cn } from "@/lib/utils/cn";
import { relativeTime } from "@/lib/utils/format";

export type NoteRow = {
  id: string;
  title: string;
  content: string;
  tags: string[];
  isPinned: boolean;
  isDemo: boolean;
  updatedAt: Date | string;
  subjectId: string | null;
  chapterId: string | null;
  subjectName: string | null;
  subjectCode: string | null;
  chapterName: string | null;
};

export type NoteTaxonomy = {
  subjects: { id: string; name: string; code: string }[];
  chapters: { id: string; name: string; subjectId: string }[];
};

const emptyDraft = (defaults?: { subjectId?: string | null; chapterId?: string | null }) => ({
  id: undefined as string | undefined,
  title: "",
  content: "",
  subjectId: defaults?.subjectId ?? "",
  chapterId: defaults?.chapterId ?? "",
  tags: "" as string,
  isPinned: false,
});

export function NotesWorkspace({
  notes,
  taxonomy,
  initialNoteId,
  startNew,
  defaults,
}: {
  notes: NoteRow[];
  taxonomy: NoteTaxonomy;
  initialNoteId?: string;
  startNew?: boolean;
  defaults?: { subjectId?: string | null; chapterId?: string | null };
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const [search, setSearch] = React.useState("");
  const [selectedId, setSelectedId] = React.useState<string | null>(initialNoteId ?? (startNew ? null : notes[0]?.id ?? null));
  const [editing, setEditing] = React.useState(startNew || notes.length === 0);
  const [draft, setDraft] = React.useState(() => {
    const existing = notes.find((note) => note.id === initialNoteId);
    if (existing && !startNew) {
      return {
        id: existing.id,
        title: existing.title,
        content: existing.content,
        subjectId: existing.subjectId ?? "",
        chapterId: existing.chapterId ?? "",
        tags: existing.tags.join(", "),
        isPinned: existing.isPinned,
      };
    }
    return emptyDraft(defaults);
  });
  const [pending, setPending] = React.useState(false);
  const [confirmDelete, setConfirmDelete] = React.useState(false);

  const filtered = notes.filter((note) => {
    if (!search) return true;
    const term = search.toLowerCase();
    return note.title.toLowerCase().includes(term) || note.content.toLowerCase().includes(term);
  });

  const selected = notes.find((note) => note.id === selectedId) ?? null;

  const chapterOptions = draft.subjectId
    ? taxonomy.chapters.filter((chapter) => chapter.subjectId === draft.subjectId)
    : taxonomy.chapters;

  const openNote = (note: NoteRow) => {
    setSelectedId(note.id);
    setEditing(false);
    setDraft({
      id: note.id,
      title: note.title,
      content: note.content,
      subjectId: note.subjectId ?? "",
      chapterId: note.chapterId ?? "",
      tags: note.tags.join(", "),
      isPinned: note.isPinned,
    });
    const params = new URLSearchParams(searchParams.toString());
    params.set("note", note.id);
    params.delete("new");
    router.replace(`/learn/notes?${params.toString()}`, { scroll: false });
  };

  const startNewNote = () => {
    setSelectedId(null);
    setDraft(emptyDraft(defaults));
    setEditing(true);
  };

  const save = async () => {
    setPending(true);
    const result = await saveNote({
      id: draft.id,
      title: draft.title,
      content: draft.content,
      subjectId: draft.subjectId || null,
      chapterId: draft.chapterId || null,
      tags: draft.tags
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean),
      isPinned: draft.isPinned,
    });
    setPending(false);
    if (!result.ok) {
      toast({ title: result.error, tone: "error" });
      return;
    }
    toast({ title: result.message ?? "Saved" });
    setDraft((prev) => ({ ...prev, id: result.data.id }));
    setSelectedId(result.data.id);
    setEditing(false);
    router.refresh();
  };

  const remove = async () => {
    if (!draft.id) return;
    setPending(true);
    const result = await deleteNote(draft.id);
    setPending(false);
    setConfirmDelete(false);
    if (!result.ok) {
      toast({ title: result.error, tone: "error" });
      return;
    }
    toast({ title: "Note deleted" });
    setSelectedId(null);
    setDraft(emptyDraft());
    setEditing(false);
    router.refresh();
  };

  const pin = async (note: NoteRow) => {
    const result = await toggleNotePin(note.id);
    if (!result.ok) toast({ title: result.error, tone: "error" });
    else router.refresh();
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
      <Card className="flex max-h-[70vh] flex-col overflow-hidden">
        <div className="border-b border-line p-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-subtle" aria-hidden />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notes…"
              aria-label="Search notes"
              className="pl-9"
            />
          </div>
          <Button className="mt-2 w-full" size="sm" onClick={startNewNote}>
            <Plus className="h-4 w-4" /> New note
          </Button>
        </div>
        <ul className="scrollbar-thin flex-1 overflow-y-auto">
          {filtered.length === 0 ? (
            <li className="p-4 text-center text-sm text-fg-muted">No notes match.</li>
          ) : (
            filtered.map((note) => (
              <li key={note.id}>
                <button
                  type="button"
                  onClick={() => openNote(note)}
                  className={cn(
                    "w-full border-b border-line p-3 text-left transition-colors last:border-0 hover:bg-surface-2",
                    selectedId === note.id && "bg-brand-soft",
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="truncate text-sm font-medium text-fg">{note.title}</p>
                    {note.isPinned ? <Pin className="h-3.5 w-3.5 shrink-0 text-brand" aria-hidden /> : null}
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-xs text-fg-muted">{note.content || "Empty note"}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    {note.subjectName ? <Badge tone="neutral">{note.subjectName}</Badge> : null}
                    {note.isDemo ? <Badge tone="warning">Demo</Badge> : null}
                    <span className="text-[11px] text-fg-subtle">{relativeTime(note.updatedAt)}</span>
                  </div>
                </button>
              </li>
            ))
          )}
        </ul>
      </Card>

      <Card className="p-5">
        {!editing && !selected ? (
          <EmptyState
            icon={Plus}
            title="Pick a note or write a new one"
            description="Notes are searchable and can be linked to a subject and chapter."
          />
        ) : editing ? (
          <div className="space-y-4">
            <Input
              value={draft.title}
              onChange={(e) => setDraft((prev) => ({ ...prev, title: e.target.value }))}
              placeholder="Note title"
              aria-label="Note title"
              className="text-lg font-semibold"
            />
            <div className="grid gap-3 sm:grid-cols-3">
              <Select
                value={draft.subjectId}
                aria-label="Subject"
                onChange={(e) => setDraft((prev) => ({ ...prev, subjectId: e.target.value, chapterId: "" }))}
              >
                <option value="">No subject</option>
                {taxonomy.subjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name}
                  </option>
                ))}
              </Select>
              <Select
                value={draft.chapterId}
                aria-label="Chapter"
                onChange={(e) => setDraft((prev) => ({ ...prev, chapterId: e.target.value }))}
              >
                <option value="">No chapter</option>
                {chapterOptions.map((chapter) => (
                  <option key={chapter.id} value={chapter.id}>
                    {chapter.name}
                  </option>
                ))}
              </Select>
              <Input
                value={draft.tags}
                onChange={(e) => setDraft((prev) => ({ ...prev, tags: e.target.value }))}
                placeholder="tags, comma separated"
                aria-label="Tags"
              />
            </div>
            <Textarea
              value={draft.content}
              onChange={(e) => setDraft((prev) => ({ ...prev, content: e.target.value }))}
              rows={16}
              placeholder="Write it in your own words — that is what makes a note worth having."
              aria-label="Note content"
              className="font-[inherit] leading-relaxed"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-sm text-fg-muted">
                <input
                  type="checkbox"
                  checked={draft.isPinned}
                  onChange={(e) => setDraft((prev) => ({ ...prev, isPinned: e.target.checked }))}
                  className="h-4 w-4 rounded border-line accent-[var(--brand)]"
                />
                Pin to top
              </label>
              <div className="flex items-center gap-2">
                {draft.id ? (
                  <Button variant="ghost" onClick={() => setConfirmDelete(true)} className="text-danger">
                    <Trash2 className="h-4 w-4" /> Delete
                  </Button>
                ) : null}
                <Button
                  variant="ghost"
                  onClick={() => {
                    if (selected) openNote(selected);
                    else setEditing(false);
                  }}
                >
                  <X className="h-4 w-4" /> Cancel
                </Button>
                <Button onClick={() => void save()} loading={pending} disabled={!draft.title.trim()}>
                  <Save className="h-4 w-4" /> Save note
                </Button>
              </div>
            </div>
          </div>
        ) : selected ? (
          <div>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold">{selected.title}</h2>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  {selected.subjectName ? <Badge tone="brand">{selected.subjectName}</Badge> : null}
                  {selected.chapterName ? <Badge tone="neutral">{selected.chapterName}</Badge> : null}
                  {selected.tags.map((tag) => (
                    <Badge key={tag} tone="outline">
                      {tag}
                    </Badge>
                  ))}
                  <span className="text-xs text-fg-subtle">updated {relativeTime(selected.updatedAt)}</span>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <Button variant="ghost" size="sm" onClick={() => void pin(selected)}>
                  <Pin className={cn("h-4 w-4", selected.isPinned && "fill-current text-brand")} />
                  {selected.isPinned ? "Unpin" : "Pin"}
                </Button>
                <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
                  Edit
                </Button>
              </div>
            </div>
            <div className="mt-4 whitespace-pre-line text-sm leading-relaxed text-fg">
              {selected.content || <span className="text-fg-subtle">This note is empty.</span>}
            </div>
          </div>
        ) : null}
      </Card>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => void remove()}
        loading={pending}
        destructive
        title="Delete this note?"
        confirmLabel="Delete"
        message="This cannot be undone."
      />
    </div>
  );
}
