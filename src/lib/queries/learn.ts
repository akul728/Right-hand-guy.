import "server-only";
import { and, asc, count, desc, eq, isNull, lte, or, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import {
  chapters,
  flashcardDecks,
  flashcards,
  formulaReviews,
  formulas,
  mindMapNodes,
  mindMaps,
  mistakes,
  notes,
  questionAttempts,
  questions,
  revisionItems,
  subjects,
  topics,
} from "@/lib/db/schema";

export async function getLearnOverview(userId: string) {
  const db = await getDb();
  const now = new Date();

  const [[dueCards], [totalCards], [dueRevision], [noteCount], [mapCount], [formulaCount], [dueMistakes]] =
    await Promise.all([
      db
        .select({ value: count() })
        .from(flashcards)
        .where(and(eq(flashcards.userId, userId), lte(flashcards.dueAt, now))),
      db.select({ value: count() }).from(flashcards).where(eq(flashcards.userId, userId)),
      db
        .select({ value: count() })
        .from(revisionItems)
        .where(and(eq(revisionItems.userId, userId), eq(revisionItems.isArchived, false), lte(revisionItems.dueAt, now))),
      db.select({ value: count() }).from(notes).where(eq(notes.userId, userId)),
      db.select({ value: count() }).from(mindMaps).where(eq(mindMaps.userId, userId)),
      db.select({ value: count() }).from(formulas).where(eq(formulas.isActive, true)),
      db
        .select({ value: count() })
        .from(mistakes)
        .where(
          and(
            eq(mistakes.userId, userId),
            eq(mistakes.status, "active"),
            sql`(${mistakes.nextReviewAt} is null or ${mistakes.nextReviewAt} <= now())`,
          ),
        ),
    ]);

  const recentNotes = await db
    .select({ id: notes.id, title: notes.title, updatedAt: notes.updatedAt, isPinned: notes.isPinned })
    .from(notes)
    .where(eq(notes.userId, userId))
    .orderBy(desc(notes.isPinned), desc(notes.updatedAt))
    .limit(4);

  return {
    dueCards: dueCards?.value ?? 0,
    totalCards: totalCards?.value ?? 0,
    dueRevision: dueRevision?.value ?? 0,
    noteCount: noteCount?.value ?? 0,
    mapCount: mapCount?.value ?? 0,
    formulaCount: formulaCount?.value ?? 0,
    dueMistakes: dueMistakes?.value ?? 0,
    recentNotes,
  };
}

/** Chapter catalogue with the user's own performance attached. */
export async function getConceptCatalogue(userId: string, subjectCode?: string) {
  const db = await getDb();
  const conditions = [eq(chapters.isActive, true)];
  if (subjectCode && subjectCode !== "all") conditions.push(eq(subjects.code, subjectCode));

  const rows = await db
    .select({
      id: chapters.id,
      name: chapters.name,
      slug: chapters.slug,
      classLevel: chapters.classLevel,
      weightage: chapters.weightage,
      subjectCode: subjects.code,
      subjectName: subjects.name,
      questionCount: sql<number>`(select count(*)::int from ${questions} q where q.chapter_id = ${chapters.id} and q.is_active = true)`,
      topicCount: sql<number>`(select count(*)::int from ${topics} t where t.chapter_id = ${chapters.id})`,
      formulaCount: sql<number>`(select count(*)::int from ${formulas} f where f.chapter_id = ${chapters.id})`,
      attempts: sql<number>`(select count(*)::int from ${questionAttempts} a join ${questions} q2 on q2.id = a.question_id where q2.chapter_id = ${chapters.id} and a.user_id = ${userId})`,
      correct: sql<number>`(select count(*)::int from ${questionAttempts} a join ${questions} q3 on q3.id = a.question_id where q3.chapter_id = ${chapters.id} and a.user_id = ${userId} and a.is_correct = true)`,
    })
    .from(chapters)
    .innerJoin(subjects, eq(subjects.id, chapters.subjectId))
    .where(and(...conditions))
    .orderBy(asc(subjects.sortOrder), asc(chapters.sortOrder), asc(chapters.name));

  return rows.map((row) => ({
    ...row,
    accuracy: row.attempts > 0 ? Math.round((row.correct / row.attempts) * 1000) / 10 : null,
  }));
}

export async function getChapterDetail(userId: string, subjectCode: string, chapterSlug: string) {
  const db = await getDb();
  const [chapter] = await db
    .select({
      id: chapters.id,
      name: chapters.name,
      slug: chapters.slug,
      classLevel: chapters.classLevel,
      weightage: chapters.weightage,
      subjectId: subjects.id,
      subjectCode: subjects.code,
      subjectName: subjects.name,
    })
    .from(chapters)
    .innerJoin(subjects, eq(subjects.id, chapters.subjectId))
    .where(and(eq(subjects.code, subjectCode), eq(chapters.slug, chapterSlug)))
    .limit(1);
  if (!chapter) return null;

  const [topicRows, formulaRows, [stats], relatedNotes, [questionCount]] = await Promise.all([
    db
      .select({ id: topics.id, name: topics.name, slug: topics.slug })
      .from(topics)
      .where(eq(topics.chapterId, chapter.id))
      .orderBy(asc(topics.sortOrder), asc(topics.name)),
    db
      .select({
        id: formulas.id,
        title: formulas.title,
        expression: formulas.expression,
        description: formulas.description,
        topic: formulas.topic,
      })
      .from(formulas)
      .where(and(eq(formulas.chapterId, chapter.id), eq(formulas.isActive, true)))
      .orderBy(asc(formulas.title)),
    db
      .select({
        attempts: sql<number>`count(*)::int`,
        correct: sql<number>`sum(case when ${questionAttempts.isCorrect} then 1 else 0 end)::int`,
        avgTime: sql<number>`coalesce(round(avg(${questionAttempts.timeTakenSeconds})), 0)::int`,
      })
      .from(questionAttempts)
      .innerJoin(questions, eq(questions.id, questionAttempts.questionId))
      .where(and(eq(questionAttempts.userId, userId), eq(questions.chapterId, chapter.id))),
    db
      .select({ id: notes.id, title: notes.title, updatedAt: notes.updatedAt })
      .from(notes)
      .where(and(eq(notes.userId, userId), eq(notes.chapterId, chapter.id)))
      .orderBy(desc(notes.updatedAt))
      .limit(5),
    db
      .select({ value: count() })
      .from(questions)
      .where(and(eq(questions.chapterId, chapter.id), eq(questions.isActive, true))),
  ]);

  return {
    chapter,
    topics: topicRows,
    formulas: formulaRows,
    notes: relatedNotes,
    questionCount: questionCount?.value ?? 0,
    stats: {
      attempts: stats?.attempts ?? 0,
      correct: stats?.correct ?? 0,
      accuracy: stats && stats.attempts > 0 ? Math.round((stats.correct / stats.attempts) * 1000) / 10 : null,
      avgTime: stats?.avgTime ?? 0,
    },
  };
}

export async function getNotes(userId: string, search?: string, subjectCode?: string) {
  const db = await getDb();
  const conditions = [eq(notes.userId, userId)];
  if (search) conditions.push(sql`(${notes.title} ilike ${`%${search}%`} or ${notes.content} ilike ${`%${search}%`})`);
  if (subjectCode && subjectCode !== "all") conditions.push(eq(subjects.code, subjectCode));

  return db
    .select({
      id: notes.id,
      title: notes.title,
      content: notes.content,
      tags: notes.tags,
      isPinned: notes.isPinned,
      isDemo: notes.isDemo,
      updatedAt: notes.updatedAt,
      subjectId: notes.subjectId,
      chapterId: notes.chapterId,
      subjectName: subjects.name,
      subjectCode: subjects.code,
      chapterName: chapters.name,
    })
    .from(notes)
    .leftJoin(subjects, eq(subjects.id, notes.subjectId))
    .leftJoin(chapters, eq(chapters.id, notes.chapterId))
    .where(and(...conditions))
    .orderBy(desc(notes.isPinned), desc(notes.updatedAt))
    .limit(200);
}

export async function getFlashcardData(userId: string, deckId?: string) {
  const db = await getDb();
  const now = new Date();

  const decks = await db
    .select({
      id: flashcardDecks.id,
      name: flashcardDecks.name,
      description: flashcardDecks.description,
      color: flashcardDecks.color,
      subjectId: flashcardDecks.subjectId,
      subjectName: subjects.name,
      total: sql<number>`(select count(*)::int from ${flashcards} c where c.deck_id = ${flashcardDecks.id})`,
      due: sql<number>`(select count(*)::int from ${flashcards} c where c.deck_id = ${flashcardDecks.id} and c.due_at <= now())`,
    })
    .from(flashcardDecks)
    .leftJoin(subjects, eq(subjects.id, flashcardDecks.subjectId))
    .where(eq(flashcardDecks.userId, userId))
    .orderBy(asc(flashcardDecks.name));

  const cardConditions = [eq(flashcards.userId, userId)];
  if (deckId && deckId !== "all") cardConditions.push(eq(flashcards.deckId, deckId));

  const cards = await db
    .select({
      id: flashcards.id,
      deckId: flashcards.deckId,
      front: flashcards.front,
      back: flashcards.back,
      status: flashcards.status,
      dueAt: flashcards.dueAt,
      intervalDays: flashcards.intervalDays,
      repetitions: flashcards.repetitions,
      lapses: flashcards.lapses,
      isDemo: flashcards.isDemo,
      subjectId: flashcards.subjectId,
      subjectName: subjects.name,
      deckName: flashcardDecks.name,
    })
    .from(flashcards)
    .leftJoin(subjects, eq(subjects.id, flashcards.subjectId))
    .leftJoin(flashcardDecks, eq(flashcardDecks.id, flashcards.deckId))
    .where(and(...cardConditions))
    .orderBy(asc(flashcards.dueAt))
    .limit(500);

  return {
    decks,
    cards,
    dueCards: cards.filter((card) => new Date(card.dueAt).getTime() <= now.getTime()),
  };
}

export async function getRevisionQueue(userId: string) {
  const db = await getDb();
  const now = new Date();

  const items = await db
    .select({
      id: revisionItems.id,
      title: revisionItems.title,
      itemType: revisionItems.itemType,
      confidence: revisionItems.confidence,
      dueAt: revisionItems.dueAt,
      intervalDays: revisionItems.intervalDays,
      repetitions: revisionItems.repetitions,
      lastReviewedAt: revisionItems.lastReviewedAt,
      subjectName: subjects.name,
      subjectCode: subjects.code,
      chapterName: chapters.name,
      chapterId: revisionItems.chapterId,
    })
    .from(revisionItems)
    .leftJoin(subjects, eq(subjects.id, revisionItems.subjectId))
    .leftJoin(chapters, eq(chapters.id, revisionItems.chapterId))
    .where(and(eq(revisionItems.userId, userId), eq(revisionItems.isArchived, false)))
    .orderBy(asc(revisionItems.dueAt))
    .limit(200);

  return {
    due: items.filter((item) => new Date(item.dueAt).getTime() <= now.getTime()),
    upcoming: items.filter((item) => new Date(item.dueAt).getTime() > now.getTime()),
  };
}

export async function getFormulaSheet(userId: string, subjectCode?: string, search?: string) {
  const db = await getDb();
  const conditions = [eq(formulas.isActive, true)];
  if (subjectCode && subjectCode !== "all") conditions.push(eq(subjects.code, subjectCode));
  if (search)
    conditions.push(
      sql`(${formulas.title} ilike ${`%${search}%`} or ${formulas.expression} ilike ${`%${search}%`} or ${formulas.description} ilike ${`%${search}%`})`,
    );

  const rows = await db
    .select({
      id: formulas.id,
      title: formulas.title,
      expression: formulas.expression,
      description: formulas.description,
      topic: formulas.topic,
      tags: formulas.tags,
      source: formulas.source,
      subjectCode: subjects.code,
      subjectName: subjects.name,
      chapterName: chapters.name,
      timesRevised: formulaReviews.timesRevised,
      lastRevisedAt: formulaReviews.lastRevisedAt,
    })
    .from(formulas)
    .innerJoin(subjects, eq(subjects.id, formulas.subjectId))
    .leftJoin(chapters, eq(chapters.id, formulas.chapterId))
    .leftJoin(formulaReviews, and(eq(formulaReviews.formulaId, formulas.id), eq(formulaReviews.userId, userId)))
    .where(and(...conditions))
    .orderBy(asc(subjects.sortOrder), asc(chapters.sortOrder), asc(formulas.title));

  return rows;
}

export async function getMindMaps(userId: string) {
  const db = await getDb();
  return db
    .select({
      id: mindMaps.id,
      title: mindMaps.title,
      updatedAt: mindMaps.updatedAt,
      subjectName: subjects.name,
      subjectCode: subjects.code,
      nodeCount: sql<number>`(select count(*)::int from ${mindMapNodes} n where n.map_id = ${mindMaps.id})`,
    })
    .from(mindMaps)
    .leftJoin(subjects, eq(subjects.id, mindMaps.subjectId))
    .where(eq(mindMaps.userId, userId))
    .orderBy(desc(mindMaps.updatedAt));
}

export async function getMindMap(userId: string, id: string) {
  const db = await getDb();
  const [map] = await db
    .select({
      id: mindMaps.id,
      title: mindMaps.title,
      subjectId: mindMaps.subjectId,
      subjectName: subjects.name,
      updatedAt: mindMaps.updatedAt,
    })
    .from(mindMaps)
    .leftJoin(subjects, eq(subjects.id, mindMaps.subjectId))
    .where(and(eq(mindMaps.id, id), eq(mindMaps.userId, userId)))
    .limit(1);
  if (!map) return null;

  const nodes = await db
    .select()
    .from(mindMapNodes)
    .where(eq(mindMapNodes.mapId, id))
    .orderBy(asc(mindMapNodes.createdAt));

  return { map, nodes };
}
