"use server";

import { z } from "zod";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { chapters, questions, subjects } from "@/lib/db/schema";
import { chatCompletion, isAiConfigured, TUTOR_SYSTEM_PROMPT, type ChatMessage } from "@/lib/ai/client";
import { offlineExplain } from "@/lib/ai/offline";
import { getWeakAreas } from "@/lib/analytics/stats";
import { consumeAiRequest } from "@/lib/plan";
import { fail, ok, withUser, type ActionResult } from "./utils";

export type TutorReply = {
  content: string;
  source: "ai" | "offline";
  model: string | null;
  notice: string | null;
};

const askSchema = z.object({
  question: z.string().trim().min(3, "Ask a fuller question").max(2000),
  history: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(4000) }))
    .max(10)
    .default([]),
});

export async function askTutor(input: z.input<typeof askSchema>): Promise<ActionResult<TutorReply>> {
  return withUser<TutorReply>(async (userId) => {
    const parsed = askSchema.safeParse(input);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Ask a question first.");
    const { question, history } = parsed.data;

    if (!isAiConfigured()) {
      const offline = await offlineExplain(question);
      return ok({
        content: offline.content,
        source: "offline",
        model: null,
        notice: "No AI provider is configured, so this was assembled from your own stored syllabus data.",
      });
    }

    // A little real context so the answer is about this student.
    const weak = await getWeakAreas(userId, 3);
    const contextLine =
      weak.length > 0
        ? `Context: this student is currently weakest in ${weak
            .map((chapter) => `${chapter.chapterName} (${Math.round(chapter.accuracy)}%)`)
            .join(", ")}. Only mention this if it is relevant.`
        : "";

    const messages: ChatMessage[] = [
      { role: "system", content: `${TUTOR_SYSTEM_PROMPT}\n\n${contextLine}`.trim() },
      ...history.map((item) => ({ role: item.role, content: item.content }) as ChatMessage),
      { role: "user", content: question },
    ];

    // Metered capability: charge it against the plan before hitting a provider.
    const { allowed, quota } = await consumeAiRequest(userId);
    if (!allowed) {
      const offline = await offlineExplain(question);
      return ok({
        content: offline.content,
        source: "offline",
        model: null,
        notice: `You have used all ${quota.limit} AI requests on the ${quota.plan} plan today. This answer was built from your stored syllabus data instead; the allowance resets tomorrow.`,
      });
    }

    const result = await chatCompletion(messages, { maxTokens: 800 });
    if (!result.ok) {
      const offline = await offlineExplain(question);
      return ok({
        content: offline.content,
        source: "offline",
        model: null,
        notice: `${result.error} Falling back to your stored syllabus data.`,
      });
    }

    return ok({ content: result.content, source: "ai", model: result.model, notice: null });
  });
}

/** "Explain this question" — used from results review and the mistake book. */
export async function explainQuestion(questionId: string): Promise<ActionResult<TutorReply>> {
  return withUser<TutorReply>(async (userId) => {
    const db = await getDb();
    const [row] = await db
      .select({
        questionText: questions.questionText,
        options: questions.options,
        correctAnswer: questions.correctAnswer,
        solution: questions.solution,
        difficulty: questions.difficulty,
        chapterName: chapters.name,
        subjectName: subjects.name,
      })
      .from(questions)
      .leftJoin(chapters, eq(chapters.id, questions.chapterId))
      .leftJoin(subjects, eq(subjects.id, questions.subjectId))
      .where(eq(questions.id, questionId))
      .limit(1);

    if (!row) return fail("Question not found.");

    if (!isAiConfigured()) {
      const solutionPart = row.solution
        ? `Stored solution:\n${row.solution}`
        : "There is no stored solution for this question yet.";
      return ok({
        content: `${row.subjectName ?? ""}${row.chapterName ? ` · ${row.chapterName}` : ""}\n\nCorrect answer: ${row.correctAnswer}\n\n${solutionPart}\n\nNo AI provider is configured, so this is the stored solution rather than a generated explanation.`,
        source: "offline",
        model: null,
        notice: "Showing the stored solution — no AI model is configured.",
      });
    }

    const optionText = Array.isArray(row.options)
      ? row.options.map((option) => `${option.key}) ${option.text}`).join("\n")
      : "";

    const { allowed: explainAllowed, quota: explainQuota } = await consumeAiRequest(userId);
    if (!explainAllowed) {
      return ok({
        content: row.solution
          ? `Correct answer: ${row.correctAnswer}\n\n${row.solution}`
          : `Correct answer: ${row.correctAnswer}`,
        source: "offline",
        model: null,
        notice: `Daily AI allowance used (${explainQuota.limit} on the ${explainQuota.plan} plan). Showing the stored solution; it resets tomorrow.`,
      });
    }

    const result = await chatCompletion(
      [
        { role: "system", content: TUTOR_SYSTEM_PROMPT },
        {
          role: "user",
          content: `Explain how to solve this ${row.difficulty} JEE question from ${row.chapterName ?? "the syllabus"}.

Question: ${row.questionText}
${optionText ? `\nOptions:\n${optionText}` : ""}

The correct answer is: ${row.correctAnswer}
${row.solution ? `\nA stored solution says: ${row.solution}` : ""}

Give the reasoning step by step, then state the single idea a student must remember to get this right next time.`,
        },
      ],
      { maxTokens: 700 },
    );

    if (!result.ok) {
      return ok({
        content: row.solution ?? `Correct answer: ${row.correctAnswer}`,
        source: "offline",
        model: null,
        notice: `${result.error} Showing the stored solution instead.`,
      });
    }

    return ok({ content: result.content, source: "ai", model: result.model, notice: null });
  });
}
