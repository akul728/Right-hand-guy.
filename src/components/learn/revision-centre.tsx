"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Archive, CalendarClock, Plus, Repeat } from "lucide-react";
import { Button, buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { archiveRevisionItem, reviewRevisionItem, saveRevisionItem } from "@/lib/actions/learn";
import { describeInterval, type ReviewGrade } from "@/lib/srs";
import { cn } from "@/lib/utils/cn";
import { relativeTime } from "@/lib/utils/format";

export type RevisionRow = {
  id: string;
  title: string;
  itemType: string;
  confidence: number;
  dueAt: Date | string;
  intervalDays: number;
  repetitions: number;
  lastReviewedAt: Date | string | null;
  subjectName: string | null;
  subjectCode: string | null;
  chapterName: string | null;
  chapterId: string | null;
};

const GRADES: { value: ReviewGrade; label: string }[] = [
  { value: "again", label: "Forgot" },
  { value: "hard", label: "Shaky" },
  { value: "okay", label: "Solid" },
  { value: "easy", label: "Mastered" },
];

export function RevisionCentre({
  due,
  upcoming,
  taxonomy,
}: {
  due: RevisionRow[];
  upcoming: RevisionRow[];
  taxonomy: { subjects: { id: string; name: string }[]; chapters: { id: string; name: string; subjectId: string }[] };
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [addOpen, setAddOpen] = React.useState(false);
  const [pendingId, setPendingId] = React.useState<string | null>(null);

  const review = async (item: RevisionRow, grade: ReviewGrade) => {
    setPendingId(item.id);
    const result = await reviewRevisionItem(item.id, grade);
    setPendingId(null);
    if (!result.ok) {
      toast({ title: result.error, tone: "error" });
      return;
    }
    toast({
      title: "Reviewed",
      description: `${item.title} comes back ${describeInterval(
        Math.max(0, (new Date(result.data.dueAt).getTime() - Date.now()) / 86_400_000),
      )}.`,
    });
    router.refresh();
  };

  const archive = async (item: RevisionRow) => {
    const result = await archiveRevisionItem(item.id);
    if (!result.ok) toast({ title: result.error, tone: "error" });
    else {
      toast({ title: "Archived" });
      router.refresh();
    }
  };

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-fg-muted">
          <span className="font-semibold text-fg">{due.length}</span> due now ·{" "}
          <span className="font-semibold text-fg">{upcoming.length}</span> scheduled
        </p>
        <Button onClick={() => setAddOpen(true)}>
          <Plus className="h-4 w-4" /> Add to queue
        </Button>
      </div>

      {due.length === 0 ? (
        <EmptyState
          icon={Repeat}
          title="Nothing due for revision"
          description={
            upcoming.length > 0
              ? "You are up to date. The next item is scheduled below."
              : "Add a chapter or concept to the queue and it will come back on a spaced schedule."
          }
          action={
            <Button onClick={() => setAddOpen(true)}>
              <Plus className="h-4 w-4" /> Add something to revise
            </Button>
          }
        />
      ) : (
        <ul className="space-y-3">
          {due.map((item) => (
            <li key={item.id}>
              <Card className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-fg">{item.title}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <Badge tone="neutral" className="capitalize">
                        {item.itemType}
                      </Badge>
                      {item.subjectName ? <Badge tone="brand">{item.subjectName}</Badge> : null}
                      {item.chapterName ? <Badge tone="outline">{item.chapterName}</Badge> : null}
                      <span className="text-xs text-fg-subtle">
                        {item.repetitions === 0 ? "First review" : `Reviewed ${item.repetitions}×`}
                        {item.lastReviewedAt ? ` · last ${relativeTime(item.lastReviewedAt)}` : ""}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {item.chapterId ? (
                      <Link
                        href={`/practice/new?chapter=${item.chapterId}&count=10`}
                        className={buttonStyles({ variant: "outline", size: "sm" })}
                      >
                        Practise
                      </Link>
                    ) : null}
                    <Button variant="ghost" size="icon-sm" aria-label="Archive" onClick={() => void archive(item)}>
                      <Archive className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 border-t border-line pt-3 sm:grid-cols-4">
                  {GRADES.map((grade) => (
                    <button
                      key={grade.value}
                      type="button"
                      disabled={pendingId === item.id}
                      onClick={() => void review(item, grade.value)}
                      className={cn(
                        "rounded-lg border border-line bg-surface py-2 text-xs font-medium transition-colors hover:border-line-strong hover:bg-surface-2 disabled:opacity-60",
                        grade.value === "again" && "hover:border-red-300 hover:text-red-700 dark:hover:text-red-300",
                        grade.value === "easy" && "hover:border-emerald-300 hover:text-emerald-700 dark:hover:text-emerald-300",
                      )}
                    >
                      {grade.label}
                    </button>
                  ))}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      {upcoming.length > 0 ? (
        <Card className="mt-6 overflow-hidden">
          <p className="border-b border-line p-4 text-sm font-semibold">Scheduled</p>
          <ul>
            {upcoming.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 border-b border-line p-3.5 last:border-0">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{item.title}</p>
                  <p className="text-xs text-fg-muted">
                    {item.subjectName ?? "General"} · reviewed {item.repetitions}×
                  </p>
                </div>
                <span className="flex shrink-0 items-center gap-1.5 text-xs text-fg-subtle">
                  <CalendarClock className="h-3.5 w-3.5" aria-hidden />
                  {relativeTime(item.dueAt)}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <AddRevisionModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        taxonomy={taxonomy}
        onSaved={() => {
          setAddOpen(false);
          router.refresh();
        }}
      />
    </>
  );
}

function AddRevisionModal({
  open,
  onClose,
  taxonomy,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  taxonomy: { subjects: { id: string; name: string }[]; chapters: { id: string; name: string; subjectId: string }[] };
  onSaved: () => void;
}) {
  const { toast } = useToast();
  const [title, setTitle] = React.useState("");
  const [itemType, setItemType] = React.useState<"chapter" | "topic" | "concept" | "note">("concept");
  const [subjectId, setSubjectId] = React.useState("");
  const [chapterId, setChapterId] = React.useState("");
  const [when, setWhen] = React.useState("now");
  const [pending, setPending] = React.useState(false);

  const chapters = subjectId ? taxonomy.chapters.filter((chapter) => chapter.subjectId === subjectId) : taxonomy.chapters;

  const save = async () => {
    setPending(true);
    const dueAt =
      when === "now"
        ? new Date().toISOString()
        : new Date(Date.now() + Number(when) * 86_400_000).toISOString();
    const result = await saveRevisionItem({
      title,
      itemType,
      subjectId: subjectId || null,
      chapterId: chapterId || null,
      dueAt,
    });
    setPending(false);
    if (!result.ok) {
      toast({ title: result.error, tone: "error" });
      return;
    }
    toast({ title: "Added to revision queue" });
    setTitle("");
    setChapterId("");
    onSaved();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add to revision queue"
      description="Anything you want to come back to on a spaced schedule."
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => void save()} loading={pending} disabled={!title.trim()}>
            Add item
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="What do you want to revise?">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Rotational dynamics — torque" />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Type">
            <Select value={itemType} onChange={(e) => setItemType(e.target.value as typeof itemType)}>
              <option value="concept">Concept</option>
              <option value="chapter">Chapter</option>
              <option value="topic">Topic</option>
              <option value="note">Note</option>
            </Select>
          </Field>
          <Field label="First review">
            <Select value={when} onChange={(e) => setWhen(e.target.value)}>
              <option value="now">Right now</option>
              <option value="1">Tomorrow</option>
              <option value="3">In 3 days</option>
              <option value="7">In a week</option>
            </Select>
          </Field>
          <Field label="Subject">
            <Select
              value={subjectId}
              onChange={(e) => {
                setSubjectId(e.target.value);
                setChapterId("");
              }}
            >
              <option value="">No subject</option>
              {taxonomy.subjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Chapter">
            <Select value={chapterId} onChange={(e) => setChapterId(e.target.value)}>
              <option value="">No chapter</option>
              {chapters.map((chapter) => (
                <option key={chapter.id} value={chapter.id}>
                  {chapter.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </div>
    </Modal>
  );
}
