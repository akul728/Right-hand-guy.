"use server";

import { revalidatePath } from "next/cache";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { flashcardDecks, flashcards, mindMapNodes, mindMaps, notes, revisionItems } from "@/lib/db/schema";
import { reviewSrs, type ReviewGrade } from "@/lib/srs";
import { fail, ok, withUser, type ActionResult } from "./utils";
import { recordHabitFromActivity } from "./habits-internal";

const uuidOrNull = z
  .string()
  .uuid()
  .optional()
  .nullable()
  .transform((value) => value || null);

/* ------------------------------------------------------------------ notes */

const noteSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(1, "Give the note a title").max(160),
  content: z.string().max(50_000).default(""),
  subjectId: uuidOrNull,
  chapterId: uuidOrNull,
  tags: z.array(z.string().trim().max(30)).max(12).default([]),
  isPinned: z.boolean().default(false),
});

export type NoteInput = z.input<typeof noteSchema>;

export async function saveNote(input: NoteInput): Promise<ActionResult<{ id: string }>> {
  return withUser<{ id: string }>(async (userId) => {
    const parsed = noteSchema.safeParse(input);
    if (!parsed.success) {
      return fail("Check the note details.", fieldErrors(parsed.error));
    }
    const data = parsed.data;
    const db = await getDb();

    if (data.id) {
      const [row] = await db
        .update(notes)
        .set({
          title: data.title,
          content: data.content,
          subjectId: data.subjectId,
          chapterId: data.chapterId,
          tags: data.tags,
          isPinned: data.isPinned,
          updatedAt: new Date(),
        })
        .where(and(eq(notes.id, data.id), eq(notes.userId, userId)))
        .returning({ id: notes.id });
      if (!row) return fail("Note not found.");
      revalidatePath("/learn/notes");
      return ok({ id: row.id }, "Note saved");
    }

    const [row] = await db
      .insert(notes)
      .values({
        userId,
        title: data.title,
        content: data.content,
        subjectId: data.subjectId,
        chapterId: data.chapterId,
        tags: data.tags,
        isPinned: data.isPinned,
      })
      .returning({ id: notes.id });

    await recordHabitFromActivity(userId, "notes");
    revalidatePath("/learn/notes");
    return ok({ id: row.id }, "Note created");
  });
}

export async function deleteNote(id: string): Promise<ActionResult<undefined>> {
  return withUser(async (userId) => {
    const db = await getDb();
    await db.delete(notes).where(and(eq(notes.id, id), eq(notes.userId, userId)));
    revalidatePath("/learn/notes");
    return ok(undefined, "Note deleted");
  });
}

export async function toggleNotePin(id: string): Promise<ActionResult<{ pinned: boolean }>> {
  return withUser<{ pinned: boolean }>(async (userId) => {
    const db = await getDb();
    const [note] = await db
      .select({ isPinned: notes.isPinned })
      .from(notes)
      .where(and(eq(notes.id, id), eq(notes.userId, userId)))
      .limit(1);
    if (!note) return fail("Note not found.");
    await db
      .update(notes)
      .set({ isPinned: !note.isPinned, updatedAt: new Date() })
      .where(and(eq(notes.id, id), eq(notes.userId, userId)));
    revalidatePath("/learn/notes");
    return ok({ pinned: !note.isPinned });
  });
}

/* ------------------------------------------------------------- flashcards */

const deckSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1, "Name the deck").max(80),
  description: z.string().trim().max(300).optional().nullable(),
  subjectId: uuidOrNull,
  color: z.string().max(20).default("indigo"),
});

export async function saveDeck(input: z.input<typeof deckSchema>): Promise<ActionResult<{ id: string }>> {
  return withUser<{ id: string }>(async (userId) => {
    const parsed = deckSchema.safeParse(input);
    if (!parsed.success) return fail("Check the deck details.", fieldErrors(parsed.error));
    const data = parsed.data;
    const db = await getDb();

    if (data.id) {
      const [row] = await db
        .update(flashcardDecks)
        .set({ name: data.name, description: data.description ?? null, subjectId: data.subjectId, color: data.color })
        .where(and(eq(flashcardDecks.id, data.id), eq(flashcardDecks.userId, userId)))
        .returning({ id: flashcardDecks.id });
      if (!row) return fail("Deck not found.");
      revalidatePath("/learn/flashcards");
      return ok({ id: row.id }, "Deck updated");
    }

    const [row] = await db
      .insert(flashcardDecks)
      .values({
        userId,
        name: data.name,
        description: data.description ?? null,
        subjectId: data.subjectId,
        color: data.color,
      })
      .returning({ id: flashcardDecks.id });
    revalidatePath("/learn/flashcards");
    return ok({ id: row.id }, "Deck created");
  });
}

export async function deleteDeck(id: string): Promise<ActionResult<undefined>> {
  return withUser(async (userId) => {
    const db = await getDb();
    await db.delete(flashcardDecks).where(and(eq(flashcardDecks.id, id), eq(flashcardDecks.userId, userId)));
    revalidatePath("/learn/flashcards");
    return ok(undefined, "Deck deleted");
  });
}

const cardSchema = z.object({
  id: z.string().uuid().optional(),
  deckId: uuidOrNull,
  front: z.string().trim().min(1, "Add the prompt").max(2000),
  back: z.string().trim().min(1, "Add the answer").max(4000),
  subjectId: uuidOrNull,
  chapterId: uuidOrNull,
  tags: z.array(z.string().trim().max(30)).max(10).default([]),
});

export async function saveFlashcard(input: z.input<typeof cardSchema>): Promise<ActionResult<{ id: string }>> {
  return withUser<{ id: string }>(async (userId) => {
    const parsed = cardSchema.safeParse(input);
    if (!parsed.success) return fail("Check the card details.", fieldErrors(parsed.error));
    const data = parsed.data;
    const db = await getDb();

    if (data.id) {
      const [row] = await db
        .update(flashcards)
        .set({
          deckId: data.deckId,
          front: data.front,
          back: data.back,
          subjectId: data.subjectId,
          chapterId: data.chapterId,
          tags: data.tags,
          updatedAt: new Date(),
        })
        .where(and(eq(flashcards.id, data.id), eq(flashcards.userId, userId)))
        .returning({ id: flashcards.id });
      if (!row) return fail("Card not found.");
      revalidatePath("/learn/flashcards");
      return ok({ id: row.id }, "Card updated");
    }

    const [row] = await db
      .insert(flashcards)
      .values({
        userId,
        deckId: data.deckId,
        front: data.front,
        back: data.back,
        subjectId: data.subjectId,
        chapterId: data.chapterId,
        tags: data.tags,
        dueAt: new Date(),
      })
      .returning({ id: flashcards.id });
    revalidatePath("/learn/flashcards");
    return ok({ id: row.id }, "Card added");
  });
}

export async function deleteFlashcard(id: string): Promise<ActionResult<undefined>> {
  return withUser(async (userId) => {
    const db = await getDb();
    await db.delete(flashcards).where(and(eq(flashcards.id, id), eq(flashcards.userId, userId)));
    revalidatePath("/learn/flashcards");
    return ok(undefined, "Card deleted");
  });
}

export async function reviewFlashcard(
  id: string,
  grade: ReviewGrade,
): Promise<ActionResult<{ dueAt: string; intervalDays: number }>> {
  return withUser<{ dueAt: string; intervalDays: number }>(async (userId) => {
    const db = await getDb();
    const [card] = await db
      .select()
      .from(flashcards)
      .where(and(eq(flashcards.id, id), eq(flashcards.userId, userId)))
      .limit(1);
    if (!card) return fail("Card not found.");

    const next = reviewSrs(
      { ease: card.ease, intervalDays: card.intervalDays, repetitions: card.repetitions },
      grade,
    );

    await db
      .update(flashcards)
      .set({
        ease: next.ease,
        intervalDays: next.intervalDays,
        repetitions: next.repetitions,
        lapses: grade === "again" ? card.lapses + 1 : card.lapses,
        dueAt: next.dueAt,
        lastReviewedAt: new Date(),
        status: grade === "again" ? "needs-revision" : next.repetitions >= 3 ? "known" : "learning",
        updatedAt: new Date(),
      })
      .where(eq(flashcards.id, id));

    await recordHabitFromActivity(userId, "flashcards");
    revalidatePath("/learn/flashcards");
    return ok({ dueAt: next.dueAt.toISOString(), intervalDays: next.intervalDays });
  });
}

/* --------------------------------------------------------------- revision */

const revisionSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(1, "What do you want to revise?").max(160),
  itemType: z.enum(["chapter", "topic", "concept", "mistake", "note"]).default("topic"),
  subjectId: uuidOrNull,
  chapterId: uuidOrNull,
  confidence: z.coerce.number().int().min(1).max(5).default(3),
  dueAt: z.string().optional().nullable(),
});

export async function saveRevisionItem(input: z.input<typeof revisionSchema>): Promise<ActionResult<{ id: string }>> {
  return withUser<{ id: string }>(async (userId) => {
    const parsed = revisionSchema.safeParse(input);
    if (!parsed.success) return fail("Check the revision item.", fieldErrors(parsed.error));
    const data = parsed.data;
    const db = await getDb();
    const dueAt = data.dueAt ? new Date(data.dueAt) : new Date();

    if (data.id) {
      const [row] = await db
        .update(revisionItems)
        .set({
          title: data.title,
          itemType: data.itemType,
          subjectId: data.subjectId,
          chapterId: data.chapterId,
          confidence: data.confidence,
          dueAt,
        })
        .where(and(eq(revisionItems.id, data.id), eq(revisionItems.userId, userId)))
        .returning({ id: revisionItems.id });
      if (!row) return fail("Revision item not found.");
      revalidatePath("/learn/revision");
      return ok({ id: row.id }, "Updated");
    }

    const [row] = await db
      .insert(revisionItems)
      .values({
        userId,
        title: data.title,
        itemType: data.itemType,
        subjectId: data.subjectId,
        chapterId: data.chapterId,
        confidence: data.confidence,
        dueAt,
      })
      .returning({ id: revisionItems.id });
    revalidatePath("/learn/revision");
    return ok({ id: row.id }, "Added to revision queue");
  });
}

export async function reviewRevisionItem(
  id: string,
  grade: ReviewGrade,
): Promise<ActionResult<{ dueAt: string }>> {
  return withUser<{ dueAt: string }>(async (userId) => {
    const db = await getDb();
    const [item] = await db
      .select()
      .from(revisionItems)
      .where(and(eq(revisionItems.id, id), eq(revisionItems.userId, userId)))
      .limit(1);
    if (!item) return fail("Revision item not found.");

    const next = reviewSrs({ ease: item.ease, intervalDays: item.intervalDays, repetitions: item.repetitions }, grade);
    const confidence = grade === "again" ? 1 : grade === "hard" ? 2 : grade === "okay" ? 4 : 5;

    await db
      .update(revisionItems)
      .set({
        ease: next.ease,
        intervalDays: next.intervalDays,
        repetitions: next.repetitions,
        dueAt: next.dueAt,
        lastReviewedAt: new Date(),
        confidence,
      })
      .where(eq(revisionItems.id, id));

    await recordHabitFromActivity(userId, "revision");
    revalidatePath("/learn/revision");
    revalidatePath("/dashboard");
    return ok({ dueAt: next.dueAt.toISOString() }, "Reviewed");
  });
}

export async function archiveRevisionItem(id: string): Promise<ActionResult<undefined>> {
  return withUser(async (userId) => {
    const db = await getDb();
    await db
      .update(revisionItems)
      .set({ isArchived: true })
      .where(and(eq(revisionItems.id, id), eq(revisionItems.userId, userId)));
    revalidatePath("/learn/revision");
    return ok(undefined, "Archived");
  });
}

/* -------------------------------------------------------------- mind maps */

export async function createMindMap(title: string, subjectId?: string | null): Promise<ActionResult<{ id: string }>> {
  return withUser<{ id: string }>(async (userId) => {
    const clean = title.trim().slice(0, 120);
    if (!clean) return fail("Give the mind map a title.");
    const db = await getDb();
    const [map] = await db
      .insert(mindMaps)
      .values({ userId, title: clean, subjectId: subjectId || null })
      .returning({ id: mindMaps.id });
    await db.insert(mindMapNodes).values({ mapId: map.id, label: clean, x: 0, y: 0, color: "indigo" });
    revalidatePath("/learn/mind-maps");
    return ok({ id: map.id }, "Mind map created");
  });
}

export async function deleteMindMap(id: string): Promise<ActionResult<undefined>> {
  return withUser(async (userId) => {
    const db = await getDb();
    await db.delete(mindMaps).where(and(eq(mindMaps.id, id), eq(mindMaps.userId, userId)));
    revalidatePath("/learn/mind-maps");
    return ok(undefined, "Mind map deleted");
  });
}

const nodeSchema = z.object({
  mapId: z.string().uuid(),
  id: z.string().uuid().optional(),
  parentId: z.string().uuid().optional().nullable(),
  label: z.string().trim().min(1).max(120),
  note: z.string().trim().max(1000).optional().nullable(),
  color: z.string().max(20).default("indigo"),
});

export async function saveMindMapNode(input: z.input<typeof nodeSchema>): Promise<ActionResult<{ id: string }>> {
  return withUser<{ id: string }>(async (userId) => {
    const parsed = nodeSchema.safeParse(input);
    if (!parsed.success) return fail("Check the node details.");
    const data = parsed.data;
    const db = await getDb();

    const [map] = await db
      .select({ id: mindMaps.id })
      .from(mindMaps)
      .where(and(eq(mindMaps.id, data.mapId), eq(mindMaps.userId, userId)))
      .limit(1);
    if (!map) return fail("Mind map not found.");

    if (data.id) {
      const [row] = await db
        .update(mindMapNodes)
        .set({ label: data.label, note: data.note ?? null, color: data.color, parentId: data.parentId ?? null })
        .where(and(eq(mindMapNodes.id, data.id), eq(mindMapNodes.mapId, data.mapId)))
        .returning({ id: mindMapNodes.id });
      if (!row) return fail("Node not found.");
      await db.update(mindMaps).set({ updatedAt: new Date() }).where(eq(mindMaps.id, data.mapId));
      revalidatePath(`/learn/mind-maps/${data.mapId}`);
      return ok({ id: row.id }, "Saved");
    }

    const [row] = await db
      .insert(mindMapNodes)
      .values({
        mapId: data.mapId,
        parentId: data.parentId ?? null,
        label: data.label,
        note: data.note ?? null,
        color: data.color,
      })
      .returning({ id: mindMapNodes.id });
    await db.update(mindMaps).set({ updatedAt: new Date() }).where(eq(mindMaps.id, data.mapId));
    revalidatePath(`/learn/mind-maps/${data.mapId}`);
    return ok({ id: row.id }, "Branch added");
  });
}

export async function deleteMindMapNode(mapId: string, nodeId: string): Promise<ActionResult<undefined>> {
  return withUser(async (userId) => {
    const db = await getDb();
    const [map] = await db
      .select({ id: mindMaps.id })
      .from(mindMaps)
      .where(and(eq(mindMaps.id, mapId), eq(mindMaps.userId, userId)))
      .limit(1);
    if (!map) return fail("Mind map not found.");

    // Remove the node and everything hanging off it.
    await db.execute(sql`
      with recursive descendants as (
        select id from mind_map_nodes where id = ${nodeId} and map_id = ${mapId}
        union all
        select n.id from mind_map_nodes n join descendants d on n.parent_id = d.id
      )
      delete from mind_map_nodes where id in (select id from descendants)
    `);
    revalidatePath(`/learn/mind-maps/${mapId}`);
    return ok(undefined, "Branch removed");
  });
}

function fieldErrors(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    if (key && !result[key]) result[key] = issue.message;
  }
  return result;
}
