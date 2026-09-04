import "server-only";
import { and, eq, ilike, or, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { chapters, formulas, questions, subjects, topics } from "@/lib/db/schema";

export type OfflineAnswer = {
  content: string;
  matchedChapter: string | null;
};

/**
 * The offline explainer. It never invents physics — it assembles an answer out
 * of what is genuinely in the database (chapter, topics, formulas, question
 * counts) and says clearly that no AI model was involved.
 */
export async function offlineExplain(question: string): Promise<OfflineAnswer> {
  const db = await getDb();
  const term = question.trim().slice(0, 120);
  const like = `%${term}%`;

  const [chapterMatch] = await db
    .select({
      id: chapters.id,
      name: chapters.name,
      slug: chapters.slug,
      classLevel: chapters.classLevel,
      weightage: chapters.weightage,
      subjectName: subjects.name,
      subjectCode: subjects.code,
    })
    .from(chapters)
    .innerJoin(subjects, eq(subjects.id, chapters.subjectId))
    .where(or(ilike(chapters.name, like), sql`${sql.raw("'" + term.replace(/'/g, "''") + "'")} ilike '%' || ${chapters.name} || '%'`))
    .limit(1);

  if (!chapterMatch) {
    const formulaMatches = await db
      .select({ title: formulas.title, expression: formulas.expression, description: formulas.description })
      .from(formulas)
      .where(and(eq(formulas.isActive, true), or(ilike(formulas.title, like), ilike(formulas.description, like))))
      .limit(5);

    if (formulaMatches.length > 0) {
      const lines = formulaMatches
        .map((formula) => `• ${formula.title}\n  ${formula.expression}${formula.description ? `\n  ${formula.description}` : ""}`)
        .join("\n\n");
      return {
        matchedChapter: null,
        content: `Here is what your formula bank has on that:\n\n${lines}\n\nThis answer was assembled from your own stored content, not from an AI model. Add an AI_API_KEY to the deployment for full explanations.`,
      };
    }

    return {
      matchedChapter: null,
      content: `I could not match that to a chapter or formula in your bank, and no AI model is configured on this deployment, so I will not guess.\n\nTwo things that will help:\n1. Try the chapter name on its own — for example "rotational motion" or "chemical equilibrium".\n2. Ask an administrator to set AI_API_KEY (and optionally AI_BASE_URL and AI_MODEL) to enable full explanations.`,
    };
  }

  const [topicRows, formulaRows, [questionCount]] = await Promise.all([
    db.select({ name: topics.name }).from(topics).where(eq(topics.chapterId, chapterMatch.id)).limit(12),
    db
      .select({ title: formulas.title, expression: formulas.expression, description: formulas.description })
      .from(formulas)
      .where(and(eq(formulas.chapterId, chapterMatch.id), eq(formulas.isActive, true)))
      .limit(8),
    db
      .select({ value: sql<number>`count(*)::int` })
      .from(questions)
      .where(and(eq(questions.chapterId, chapterMatch.id), eq(questions.isActive, true))),
  ]);

  const parts: string[] = [];
  parts.push(`${chapterMatch.name} — ${chapterMatch.subjectName}, class ${chapterMatch.classLevel}.`);
  if (chapterMatch.weightage) parts.push(`Roughly ${chapterMatch.weightage}% of the paper historically.`);

  if (topicRows.length > 0) {
    parts.push(`\nTopics in this chapter:\n${topicRows.map((topic) => `• ${topic.name}`).join("\n")}`);
  }

  if (formulaRows.length > 0) {
    parts.push(
      `\nKey formulas from your bank:\n${formulaRows
        .map((formula) => `• ${formula.title}: ${formula.expression}${formula.description ? ` — ${formula.description}` : ""}`)
        .join("\n")}`,
    );
  }

  parts.push(`\nYour bank has ${questionCount?.value ?? 0} active questions from this chapter.`);
  parts.push(
    `\nThis summary was built from your own stored syllabus and formula data — no AI model is configured on this deployment, so nothing here is generated prose.`,
  );

  return { matchedChapter: chapterMatch.name, content: parts.join("\n") };
}
