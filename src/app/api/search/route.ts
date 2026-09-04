import { NextResponse } from "next/server";
import { and, eq, ilike, or, sql } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { chapters, flashcards, mindMaps, notes, questions, subjects, tasks, topics } from "@/lib/db/schema";

export const dynamic = "force-dynamic";

type SearchResult = {
  type: "question" | "note" | "flashcard" | "task" | "chapter" | "topic" | "mind-map";
  id: string;
  title: string;
  subtitle?: string;
  href: string;
};

/** Global search. Private entities are always scoped to the signed-in user. */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ results: [] }, { status: 401 });

  const url = new URL(request.url);
  const q = (url.searchParams.get("q") ?? "").trim();
  if (q.length < 2) return NextResponse.json({ results: [] });

  const like = `%${q}%`;
  const db = await getDb();

  const [noteRows, flashcardRows, taskRows, chapterRows, topicRows, questionRows, mapRows] = await Promise.all([
    db
      .select({ id: notes.id, title: notes.title, content: notes.content })
      .from(notes)
      .where(and(eq(notes.userId, user.id), or(ilike(notes.title, like), ilike(notes.content, like))))
      .limit(5),
    db
      .select({ id: flashcards.id, front: flashcards.front, back: flashcards.back })
      .from(flashcards)
      .where(and(eq(flashcards.userId, user.id), or(ilike(flashcards.front, like), ilike(flashcards.back, like))))
      .limit(5),
    db
      .select({ id: tasks.id, title: tasks.title, status: tasks.status })
      .from(tasks)
      .where(and(eq(tasks.userId, user.id), ilike(tasks.title, like)))
      .limit(5),
    db
      .select({ id: chapters.id, name: chapters.name, subject: subjects.name })
      .from(chapters)
      .innerJoin(subjects, eq(subjects.id, chapters.subjectId))
      .where(ilike(chapters.name, like))
      .limit(5),
    db
      .select({ id: topics.id, name: topics.name, chapter: chapters.name, chapterId: chapters.id })
      .from(topics)
      .innerJoin(chapters, eq(chapters.id, topics.chapterId))
      .where(ilike(topics.name, like))
      .limit(5),
    db
      .select({
        id: questions.id,
        text: sql<string>`substring(${questions.questionText} from 1 for 110)`,
        subject: subjects.name,
      })
      .from(questions)
      .innerJoin(subjects, eq(subjects.id, questions.subjectId))
      .where(and(eq(questions.isActive, true), ilike(questions.questionText, like)))
      .limit(6),
    db
      .select({ id: mindMaps.id, title: mindMaps.title })
      .from(mindMaps)
      .where(and(eq(mindMaps.userId, user.id), ilike(mindMaps.title, like)))
      .limit(4),
  ]);

  const results: SearchResult[] = [
    ...questionRows.map((r) => ({
      type: "question" as const,
      id: r.id,
      title: r.text,
      subtitle: r.subject,
      href: `/practice/question/${r.id}`,
    })),
    ...noteRows.map((r) => ({
      type: "note" as const,
      id: r.id,
      title: r.title,
      subtitle: r.content.slice(0, 80),
      href: `/learn/notes?note=${r.id}`,
    })),
    ...flashcardRows.map((r) => ({
      type: "flashcard" as const,
      id: r.id,
      title: r.front,
      subtitle: r.back.slice(0, 80),
      href: `/learn/flashcards?card=${r.id}`,
    })),
    ...taskRows.map((r) => ({
      type: "task" as const,
      id: r.id,
      title: r.title,
      subtitle: r.status === "done" ? "Completed" : "Pending",
      href: "/planner/tasks",
    })),
    ...chapterRows.map((r) => ({
      type: "chapter" as const,
      id: r.id,
      title: r.name,
      subtitle: r.subject,
      href: `/practice/questions?chapter=${r.id}`,
    })),
    ...topicRows.map((r) => ({
      type: "topic" as const,
      id: r.id,
      title: r.name,
      subtitle: r.chapter,
      href: `/practice/questions?topic=${r.id}`,
    })),
    ...mapRows.map((r) => ({
      type: "mind-map" as const,
      id: r.id,
      title: r.title,
      href: `/learn/mind-maps/${r.id}`,
    })),
  ];

  return NextResponse.json({ results });
}
