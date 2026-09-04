"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Eye, Layers, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { Modal, ConfirmDialog } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { deleteDeck, deleteFlashcard, reviewFlashcard, saveDeck, saveFlashcard } from "@/lib/actions/learn";
import { describeInterval, type ReviewGrade } from "@/lib/srs";
import { cn } from "@/lib/utils/cn";
import { relativeTime } from "@/lib/utils/format";

export type DeckRow = {
  id: string;
  name: string;
  description: string | null;
  color: string;
  subjectId: string | null;
  subjectName: string | null;
  total: number;
  due: number;
};

export type CardRow = {
  id: string;
  deckId: string | null;
  front: string;
  back: string;
  status: string;
  dueAt: Date | string;
  intervalDays: number;
  repetitions: number;
  lapses: number;
  isDemo: boolean;
  subjectId: string | null;
  subjectName: string | null;
  deckName: string | null;
};

const GRADES: { value: ReviewGrade; label: string; hint: string; tone: string }[] = [
  { value: "again", label: "Again", hint: "No idea", tone: "border-red-300 text-red-700 dark:text-red-300" },
  { value: "hard", label: "Hard", hint: "Got there slowly", tone: "border-amber-300 text-amber-700 dark:text-amber-300" },
  { value: "okay", label: "Good", hint: "Knew it", tone: "border-emerald-300 text-emerald-700 dark:text-emerald-300" },
  { value: "easy", label: "Easy", hint: "Instant", tone: "border-sky-300 text-sky-700 dark:text-sky-300" },
];

export function FlashcardsWorkspace({
  decks,
  cards,
  subjects,
  startInReview,
}: {
  decks: DeckRow[];
  cards: CardRow[];
  subjects: { id: string; name: string }[];
  startInReview?: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [deckFilter, setDeckFilter] = React.useState<string>("all");
  const [reviewing, setReviewing] = React.useState(Boolean(startInReview));
  const [deckModal, setDeckModal] = React.useState<null | DeckRow | "new">(null);
  const [cardModal, setCardModal] = React.useState<null | CardRow | "new">(null);
  const [confirmDeck, setConfirmDeck] = React.useState<DeckRow | null>(null);
  const [confirmCard, setConfirmCard] = React.useState<CardRow | null>(null);

  const visibleCards = cards.filter((card) => deckFilter === "all" || card.deckId === deckFilter);
  const dueCards = visibleCards.filter((card) => new Date(card.dueAt).getTime() <= Date.now());

  if (reviewing) {
    return (
      <ReviewSession
        cards={dueCards.length > 0 ? dueCards : visibleCards.slice(0, 20)}
        onExit={() => {
          setReviewing(false);
          router.refresh();
        }}
      />
    );
  }

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <Select
          value={deckFilter}
          onChange={(e) => setDeckFilter(e.target.value)}
          aria-label="Filter by deck"
          className="max-w-xs"
        >
          <option value="all">All decks ({cards.length})</option>
          {decks.map((deck) => (
            <option key={deck.id} value={deck.id}>
              {deck.name} ({deck.total})
            </option>
          ))}
        </Select>
        <Button variant="outline" onClick={() => setDeckModal("new")}>
          <Layers className="h-4 w-4" /> New deck
        </Button>
        <Button variant="outline" onClick={() => setCardModal("new")}>
          <Plus className="h-4 w-4" /> New card
        </Button>
        <Button
          className="ml-auto"
          disabled={visibleCards.length === 0}
          onClick={() => setReviewing(true)}
        >
          <Eye className="h-4 w-4" />
          {dueCards.length > 0 ? `Review ${dueCards.length} due` : "Practise anyway"}
        </Button>
      </div>

      {decks.length > 0 ? (
        <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {decks.map((deck) => (
            <Card key={deck.id} className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{deck.name}</p>
                  {deck.subjectName ? <Badge tone="neutral">{deck.subjectName}</Badge> : null}
                </div>
                <div className="flex shrink-0 gap-0.5">
                  <Button variant="ghost" size="icon-sm" aria-label="Edit deck" onClick={() => setDeckModal(deck)}>
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button variant="ghost" size="icon-sm" aria-label="Delete deck" onClick={() => setConfirmDeck(deck)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
              {deck.description ? <p className="mt-1.5 line-clamp-2 text-xs text-fg-muted">{deck.description}</p> : null}
              <p className="mt-2 text-xs text-fg-subtle">
                {deck.total} cards · {deck.due} due
              </p>
            </Card>
          ))}
        </div>
      ) : null}

      {visibleCards.length === 0 ? (
        <EmptyState
          icon={Layers}
          title="No flashcards yet"
          description="Make cards for the things you keep forgetting — formulas, exceptions, reaction conditions."
          action={
            <Button onClick={() => setCardModal("new")}>
              <Plus className="h-4 w-4" /> Create your first card
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <ul>
            {visibleCards.map((card) => {
              const due = new Date(card.dueAt).getTime() <= Date.now();
              return (
                <li key={card.id} className="flex items-start gap-3 border-b border-line p-4 last:border-0">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-fg">{card.front}</p>
                    <p className="mt-1 line-clamp-2 text-sm text-fg-muted">{card.back}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {card.deckName ? <Badge tone="neutral">{card.deckName}</Badge> : null}
                      {card.subjectName ? <Badge tone="brand">{card.subjectName}</Badge> : null}
                      {card.isDemo ? <Badge tone="warning">Demo</Badge> : null}
                      <Badge tone={due ? "info" : "outline"}>
                        {due ? "Due now" : `Due ${relativeTime(card.dueAt)}`}
                      </Badge>
                      <span className="text-[11px] text-fg-subtle capitalize">{card.status}</span>
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-0.5">
                    <Button variant="ghost" size="icon-sm" aria-label="Edit card" onClick={() => setCardModal(card)}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon-sm" aria-label="Delete card" onClick={() => setConfirmCard(card)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <DeckModal
        state={deckModal}
        subjects={subjects}
        onClose={() => setDeckModal(null)}
        onSaved={() => {
          setDeckModal(null);
          router.refresh();
        }}
      />
      <CardModal
        state={cardModal}
        decks={decks}
        subjects={subjects}
        defaultDeckId={deckFilter === "all" ? null : deckFilter}
        onClose={() => setCardModal(null)}
        onSaved={() => {
          setCardModal(null);
          router.refresh();
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmDeck)}
        onClose={() => setConfirmDeck(null)}
        title="Delete this deck?"
        confirmLabel="Delete deck"
        destructive
        message="The cards inside it are kept, but they will no longer belong to a deck."
        onConfirm={async () => {
          if (!confirmDeck) return;
          const result = await deleteDeck(confirmDeck.id);
          setConfirmDeck(null);
          if (!result.ok) toast({ title: result.error, tone: "error" });
          else {
            toast({ title: "Deck deleted" });
            router.refresh();
          }
        }}
      />
      <ConfirmDialog
        open={Boolean(confirmCard)}
        onClose={() => setConfirmCard(null)}
        title="Delete this card?"
        confirmLabel="Delete card"
        destructive
        message="This cannot be undone."
        onConfirm={async () => {
          if (!confirmCard) return;
          const result = await deleteFlashcard(confirmCard.id);
          setConfirmCard(null);
          if (!result.ok) toast({ title: result.error, tone: "error" });
          else {
            toast({ title: "Card deleted" });
            router.refresh();
          }
        }}
      />
    </>
  );
}

function ReviewSession({ cards, onExit }: { cards: CardRow[]; onExit: () => void }) {
  const { toast } = useToast();
  const [index, setIndex] = React.useState(0);
  const [revealed, setRevealed] = React.useState(false);
  const [pending, setPending] = React.useState(false);
  const [reviewed, setReviewed] = React.useState(0);
  const [again, setAgain] = React.useState(0);

  const card = cards[index];

  if (!card) {
    return (
      <Card className="p-8 text-center">
        <p className="text-lg font-semibold">Review complete</p>
        <p className="mt-1 text-sm text-fg-muted">
          {reviewed} cards reviewed{again > 0 ? ` · ${again} need another look soon` : ""}.
        </p>
        <Button className="mt-4" onClick={onExit}>
          Back to deck
        </Button>
      </Card>
    );
  }

  const grade = async (value: ReviewGrade) => {
    setPending(true);
    const result = await reviewFlashcard(card.id, value);
    setPending(false);
    if (!result.ok) {
      toast({ title: result.error, tone: "error" });
      return;
    }
    setReviewed((n) => n + 1);
    if (value === "again") setAgain((n) => n + 1);
    toast({ title: `Next review ${describeInterval(result.data.intervalDays)}`, tone: "success" });
    setRevealed(false);
    setIndex((i) => i + 1);
  };

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm text-fg-muted">
          Card {index + 1} of {cards.length}
        </p>
        <Button variant="ghost" size="sm" onClick={onExit}>
          Exit review
        </Button>
      </div>
      <div className="mb-4 h-1 overflow-hidden rounded-full bg-surface-3">
        <div className="h-full rounded-full bg-brand transition-[width]" style={{ width: `${(index / cards.length) * 100}%` }} />
      </div>

      <Card className="min-h-[280px] p-6">
        <p className="text-xs font-semibold uppercase tracking-wide text-fg-subtle">Prompt</p>
        <p className="mt-2 whitespace-pre-line text-lg leading-relaxed text-fg">{card.front}</p>

        {revealed ? (
          <div className="mt-6 border-t border-line pt-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-fg-subtle">Answer</p>
            <p className="mt-2 whitespace-pre-line text-base leading-relaxed text-fg">{card.back}</p>
          </div>
        ) : null}
      </Card>

      {revealed ? (
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {GRADES.map((item) => (
            <button
              key={item.value}
              type="button"
              disabled={pending}
              onClick={() => void grade(item.value)}
              className={cn(
                "rounded-xl border-2 bg-surface p-3 text-center transition-all hover:-translate-y-0.5 disabled:opacity-60",
                item.tone,
              )}
            >
              <span className="block text-sm font-semibold">{item.label}</span>
              <span className="mt-0.5 block text-[11px] text-fg-subtle">{item.hint}</span>
            </button>
          ))}
        </div>
      ) : (
        <Button className="mt-4 w-full" size="lg" onClick={() => setRevealed(true)}>
          <RotateCcw className="h-4 w-4" /> Show answer
        </Button>
      )}
    </div>
  );
}

function DeckModal({
  state,
  subjects,
  onClose,
  onSaved,
}: {
  state: null | DeckRow | "new";
  subjects: { id: string; name: string }[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const { toast } = useToast();
  const deck = state === "new" || state === null ? null : state;
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [subjectId, setSubjectId] = React.useState("");
  const [pending, setPending] = React.useState(false);

  React.useEffect(() => {
    setName(deck?.name ?? "");
    setDescription(deck?.description ?? "");
    setSubjectId(deck?.subjectId ?? "");
  }, [deck]);

  const save = async () => {
    setPending(true);
    const result = await saveDeck({ id: deck?.id, name, description, subjectId: subjectId || null });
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
      title={deck ? "Edit deck" : "New deck"}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => void save()} loading={pending} disabled={!name.trim()}>
            Save deck
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Deck name">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Organic name reactions" />
        </Field>
        <Field label="Description" hint="Optional">
          <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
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
  );
}

function CardModal({
  state,
  decks,
  subjects,
  defaultDeckId,
  onClose,
  onSaved,
}: {
  state: null | CardRow | "new";
  decks: DeckRow[];
  subjects: { id: string; name: string }[];
  defaultDeckId: string | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { toast } = useToast();
  const card = state === "new" || state === null ? null : state;
  const [front, setFront] = React.useState("");
  const [back, setBack] = React.useState("");
  const [deckId, setDeckId] = React.useState("");
  const [subjectId, setSubjectId] = React.useState("");
  const [pending, setPending] = React.useState(false);

  React.useEffect(() => {
    setFront(card?.front ?? "");
    setBack(card?.back ?? "");
    setDeckId(card?.deckId ?? defaultDeckId ?? "");
    setSubjectId(card?.subjectId ?? "");
  }, [card, defaultDeckId]);

  const save = async () => {
    setPending(true);
    const result = await saveFlashcard({
      id: card?.id,
      front,
      back,
      deckId: deckId || null,
      subjectId: subjectId || null,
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
      title={card ? "Edit card" : "New flashcard"}
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => void save()} loading={pending} disabled={!front.trim() || !back.trim()}>
            Save card
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Front" hint="The prompt you want to recall from">
          <Textarea value={front} onChange={(e) => setFront(e.target.value)} rows={3} />
        </Field>
        <Field label="Back" hint="The answer">
          <Textarea value={back} onChange={(e) => setBack(e.target.value)} rows={4} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Deck">
            <Select value={deckId} onChange={(e) => setDeckId(e.target.value)}>
              <option value="">No deck</option>
              {decks.map((deck) => (
                <option key={deck.id} value={deck.id}>
                  {deck.name}
                </option>
              ))}
            </Select>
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
      </div>
    </Modal>
  );
}
