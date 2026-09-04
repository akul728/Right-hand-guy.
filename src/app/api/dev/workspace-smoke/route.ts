import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { requireUserId } from "@/lib/auth/session";
import {
  flashcards,
  habitEntries,
  notes,
  revisionItems,
  studySessions,
  tasks,
  timetableBlocks,
} from "@/lib/db/schema";
import { reviewFlashcard, reviewRevisionItem, saveFlashcard, saveNote, saveRevisionItem } from "@/lib/actions/learn";
import { logStudySession, saveExam, saveHabit, saveTimetableBlock, toggleHabitEntry } from "@/lib/actions/planner";
import { createTask, toggleTask } from "@/lib/actions/tasks";
import { toggleBookmark } from "@/lib/actions/practice";
import { explainQuestion } from "@/lib/actions/tutor";
import { questions } from "@/lib/db/schema";
import { getBookmarkedFormulas } from "@/lib/queries/practice";
import { formulas } from "@/lib/db/schema";

/**
 * Dev-only: drives the real Learn + Planner server actions end to end and then
 * re-reads the database, proving each feature is wired to the data layer rather
 * than to component state. Returns 404 outside development.
 */
export async function GET() {
  if (process.env.NODE_ENV !== "development") return new NextResponse("Not found", { status: 404 });

  const userId = await requireUserId();
  const db = await getDb();
  const stamp = Date.now();
  const steps: Record<string, unknown> = {};

  const count = async (table: Parameters<typeof db.select>[0] extends never ? never : never) => table;
  void count;

  const countRows = async (fn: () => Promise<{ value: number }[]>) => (await fn())[0]?.value ?? 0;

  const before = {
    notes: await countRows(() =>
      db.select({ value: sql<number>`count(*)::int` }).from(notes).where(eq(notes.userId, userId)),
    ),
    flashcards: await countRows(() =>
      db.select({ value: sql<number>`count(*)::int` }).from(flashcards).where(eq(flashcards.userId, userId)),
    ),
    revision: await countRows(() =>
      db.select({ value: sql<number>`count(*)::int` }).from(revisionItems).where(eq(revisionItems.userId, userId)),
    ),
    tasks: await countRows(() =>
      db.select({ value: sql<number>`count(*)::int` }).from(tasks).where(eq(tasks.userId, userId)),
    ),
    timetable: await countRows(() =>
      db.select({ value: sql<number>`count(*)::int` }).from(timetableBlocks).where(eq(timetableBlocks.userId, userId)),
    ),
    studySessions: await countRows(() =>
      db.select({ value: sql<number>`count(*)::int` }).from(studySessions).where(eq(studySessions.userId, userId)),
    ),
    habitEntries: await countRows(() =>
      db.select({ value: sql<number>`count(*)::int` }).from(habitEntries).where(eq(habitEntries.userId, userId)),
    ),
  };

  // --- Learn -------------------------------------------------------------
  const note = await saveNote({ title: `QA note ${stamp}`, content: "Written by the workspace harness." });
  steps.saveNote = note.ok ? { id: note.data.id } : note;

  const card = await saveFlashcard({ front: `QA prompt ${stamp}`, back: "QA answer" });
  steps.saveFlashcard = card.ok ? { id: card.data.id } : card;

  if (card.ok) {
    const review = await reviewFlashcard(card.data.id, "okay");
    steps.reviewFlashcard = review.ok ? review.data : review;
    const [row] = await db
      .select({ dueAt: flashcards.dueAt, reps: flashcards.repetitions, status: flashcards.status })
      .from(flashcards)
      .where(eq(flashcards.id, card.data.id))
      .limit(1);
    steps.flashcardAfterReview = row;
  }

  const revision = await saveRevisionItem({ title: `QA revision ${stamp}`, itemType: "concept" });
  steps.saveRevisionItem = revision.ok ? { id: revision.data.id } : revision;
  if (revision.ok) {
    const reviewed = await reviewRevisionItem(revision.data.id, "hard");
    steps.reviewRevisionItem = reviewed.ok ? reviewed.data : reviewed;
  }

  // --- Planner -----------------------------------------------------------
  const task = await createTask({ title: `QA task ${stamp}`, estimatedMinutes: 25 });
  steps.createTask = task.ok ? { id: task.data.id } : task;
  if (task.ok) {
    const toggled = await toggleTask(task.data.id, true);
    steps.toggleTask = toggled.ok ? "done" : toggled;
    const [row] = await db
      .select({ status: tasks.status, completedAt: tasks.completedAt })
      .from(tasks)
      .where(eq(tasks.id, task.data.id))
      .limit(1);
    steps.taskAfterToggle = row;
  }

  const block = await saveTimetableBlock({ dayOfWeek: 2, startMinute: 17 * 60, endMinute: 18 * 60, kind: "study" });
  steps.saveTimetableBlock = block.ok ? { id: block.data.id } : block;

  // Overlap must be rejected — the timetable has to stay physically possible.
  const clash = await saveTimetableBlock({ dayOfWeek: 2, startMinute: 17 * 60 + 30, endMinute: 18 * 60 + 30, kind: "study" });
  steps.overlapRejected = clash.ok ? "NOT REJECTED (bug)" : clash.error;

  const habit = await saveHabit({ name: `QA habit ${stamp}`, targetPerWeek: 5 });
  steps.saveHabit = habit.ok ? { id: habit.data.id } : habit;
  if (habit.ok) {
    const today = new Date().toISOString().slice(0, 10);
    const on = await toggleHabitEntry(habit.data.id, today);
    const off = await toggleHabitEntry(habit.data.id, today);
    steps.habitToggleOnOff = { on: on.ok ? on.data : on, off: off.ok ? off.data : off };
    const future = await toggleHabitEntry(habit.data.id, "2099-01-01");
    steps.futureHabitRejected = future.ok ? "NOT REJECTED (bug)" : future.error;
  }

  const exam = await saveExam({ name: `QA exam ${stamp}`, examDate: "2027-01-24", target: "250+" });
  steps.saveExam = exam.ok ? { id: exam.data.id } : exam;

  const study = await logStudySession({ type: "manual", minutes: 30, topic: "QA harness session" });
  steps.logStudySession = study.ok ? study.data : study;

  // --- Saved formulas: star one, prove it is readable on the saved page ------
  const [someFormula] = await db.select({ id: formulas.id, title: formulas.title }).from(formulas).limit(1);
  if (someFormula) {
    const starred = await toggleBookmark("formula", someFormula.id, someFormula.title);
    const savedList = await getBookmarkedFormulas(userId);
    steps.formulaBookmark = {
      starred: starred.ok ? starred.data : starred,
      visibleOnSavedPage: savedList.some((row) => row.id === someFormula.id),
      savedCount: savedList.length,
    };
    // Unstar again so the harness leaves no trace.
    await toggleBookmark("formula", someFormula.id, someFormula.title);
    steps.formulaBookmarkAfterUnstar = (await getBookmarkedFormulas(userId)).length;
  }

  // --- AI explain: must return the stored solution when AI is switched off ---
  const [someQuestion] = await db.select({ id: questions.id }).from(questions).limit(1);
  if (someQuestion) {
    const explained = await explainQuestion(someQuestion.id);
    steps.explainQuestion = explained.ok
      ? {
          source: explained.data.source,
          model: explained.data.model,
          contentPreview: explained.data.content.slice(0, 120),
          notice: explained.data.notice,
        }
      : explained;
  }

  const after = {
    notes: await countRows(() =>
      db.select({ value: sql<number>`count(*)::int` }).from(notes).where(eq(notes.userId, userId)),
    ),
    flashcards: await countRows(() =>
      db.select({ value: sql<number>`count(*)::int` }).from(flashcards).where(eq(flashcards.userId, userId)),
    ),
    revision: await countRows(() =>
      db.select({ value: sql<number>`count(*)::int` }).from(revisionItems).where(eq(revisionItems.userId, userId)),
    ),
    tasks: await countRows(() =>
      db.select({ value: sql<number>`count(*)::int` }).from(tasks).where(eq(tasks.userId, userId)),
    ),
    timetable: await countRows(() =>
      db.select({ value: sql<number>`count(*)::int` }).from(timetableBlocks).where(eq(timetableBlocks.userId, userId)),
    ),
    studySessions: await countRows(() =>
      db.select({ value: sql<number>`count(*)::int` }).from(studySessions).where(eq(studySessions.userId, userId)),
    ),
    habitEntries: await countRows(() =>
      db
        .select({ value: sql<number>`count(*)::int` })
        .from(habitEntries)
        .where(and(eq(habitEntries.userId, userId))),
    ),
  };

  return NextResponse.json({ userId, before, after, steps });
}
