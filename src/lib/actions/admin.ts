"use server";

import { revalidatePath } from "next/cache";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { importBatches, questionReports, questions } from "@/lib/db/schema";
import { importQuestions, parseCsv, type ImportResult } from "@/lib/questions/import";
import { getPlanLimits } from "@/lib/plan";
import { fail, ok, withAdmin, type ActionResult } from "./utils";

const importSchema = z.object({
  filename: z.string().trim().max(200).default("pasted-data"),
  format: z.enum(["csv", "json"]),
  content: z.string().min(2, "Nothing to import").max(4_000_000),
  sourceType: z.enum(["imported", "demo", "user"]).default("imported"),
  defaultSource: z.string().trim().max(120).default("Imported dataset"),
  createMissingTaxonomy: z.boolean().default(true),
  dryRun: z.boolean().default(false),
});

export type ImportInput = z.input<typeof importSchema>;
export type ImportOutcome = ImportResult & { dryRun: boolean; batchId: string | null };

/**
 * Validates and imports a CSV/JSON question file. Duplicates are detected by a
 * content hash, so re-importing the same file is safe.
 */
export async function importQuestionFile(input: ImportInput): Promise<ActionResult<ImportOutcome>> {
  return withAdmin<ImportOutcome>(async (userId) => {
    const parsed = importSchema.safeParse(input);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the import settings.");
    const data = parsed.data;

    let rows: unknown[];
    if (data.format === "csv") {
      try {
        rows = parseCsv(data.content);
      } catch (error) {
        return fail(`Could not parse the CSV: ${error instanceof Error ? error.message : "unknown error"}`);
      }
    } else {
      try {
        const json = JSON.parse(data.content);
        rows = Array.isArray(json) ? json : Array.isArray(json?.questions) ? json.questions : [json];
      } catch (error) {
        return fail(`Could not parse the JSON: ${error instanceof Error ? error.message : "unknown error"}`);
      }
    }

    if (rows.length === 0) return fail("The file parsed cleanly but contained no rows.");
    const { plan, limits } = await getPlanLimits(userId);
    if (rows.length > limits.importRowsPerFile) {
      return fail(
        `That file has ${rows.length} rows; the ${plan} plan accepts ${limits.importRowsPerFile} per import. Split the file and run it again.`,
      );
    }

    const db = await getDb();

    if (data.dryRun) {
      // Validate only — nothing is written.
      const { questionImportSchema, normaliseImportRow } = await import("@/lib/questions/import");
      const errors: { row: number; message: string }[] = [];
      let valid = 0;
      rows.forEach((row, index) => {
        const check = questionImportSchema.safeParse(normaliseImportRow(row));
        if (check.success) valid += 1;
        else
          errors.push({
            row: index + 1,
            message: check.error.issues.map((issue) => `${issue.path.join(".") || "row"}: ${issue.message}`).join("; "),
          });
      });
      return ok({
        total: rows.length,
        inserted: 0,
        duplicates: 0,
        failed: errors.length,
        errors: errors.slice(0, 50),
        dryRun: true,
        batchId: null,
      });
    }

    const result = await importQuestions(db, rows, {
      sourceType: data.sourceType,
      defaultSource: data.defaultSource,
      createdBy: userId,
      createMissingTaxonomy: data.createMissingTaxonomy,
    });

    const [batch] = await db
      .insert(importBatches)
      .values({
        userId,
        filename: data.filename,
        format: data.format,
        total: result.total,
        inserted: result.inserted,
        duplicates: result.duplicates,
        failed: result.failed,
        errors: result.errors.slice(0, 100),
      })
      .returning({ id: importBatches.id });

    revalidatePath("/admin");
    revalidatePath("/admin/questions");
    revalidatePath("/practice/questions");

    return ok(
      { ...result, dryRun: false, batchId: batch.id },
      `${result.inserted} imported · ${result.duplicates} duplicates skipped · ${result.failed} failed`,
    );
  });
}

export async function setQuestionActive(questionId: string, isActive: boolean): Promise<ActionResult<undefined>> {
  return withAdmin(async () => {
    const db = await getDb();
    await db.update(questions).set({ isActive, updatedAt: new Date() }).where(eq(questions.id, questionId));
    revalidatePath("/admin/questions");
    revalidatePath("/practice/questions");
    return ok(undefined, isActive ? "Question re-activated" : "Question hidden from practice");
  });
}

export async function deleteQuestion(questionId: string): Promise<ActionResult<undefined>> {
  return withAdmin(async () => {
    const db = await getDb();
    await db.delete(questions).where(eq(questions.id, questionId));
    revalidatePath("/admin/questions");
    return ok(undefined, "Question deleted");
  });
}

const editSchema = z.object({
  id: z.string().uuid(),
  questionText: z.string().trim().min(5).max(8000),
  correctAnswer: z.string().trim().min(1).max(500),
  solution: z.string().trim().max(8000).optional().nullable(),
  difficulty: z.enum(["easy", "medium", "hard"]),
  isActive: z.boolean(),
});

export async function updateQuestion(input: z.input<typeof editSchema>): Promise<ActionResult<undefined>> {
  return withAdmin(async () => {
    const parsed = editSchema.safeParse(input);
    if (!parsed.success) return fail("Check the question fields.");
    const data = parsed.data;

    const db = await getDb();
    await db
      .update(questions)
      .set({
        questionText: data.questionText,
        correctAnswer: data.correctAnswer,
        solution: data.solution || null,
        difficulty: data.difficulty,
        isActive: data.isActive,
        updatedAt: new Date(),
      })
      .where(eq(questions.id, data.id));

    revalidatePath("/admin/questions");
    revalidatePath(`/practice/question/${data.id}`);
    return ok(undefined, "Question updated");
  });
}

export async function resolveReport(
  reportId: string,
  status: "resolved" | "dismissed",
): Promise<ActionResult<undefined>> {
  return withAdmin(async () => {
    const db = await getDb();
    await db.update(questionReports).set({ status }).where(eq(questionReports.id, reportId));
    revalidatePath("/admin");
    return ok(undefined, status === "resolved" ? "Report resolved" : "Report dismissed");
  });
}

/** Bulk-hide every question flagged by more than one student. */
export async function hideHeavilyReported(): Promise<ActionResult<{ hidden: number }>> {
  return withAdmin<{ hidden: number }>(async () => {
    const db = await getDb();
    const rows = await db
      .select({ questionId: questionReports.questionId, reports: sql<number>`count(*)::int` })
      .from(questionReports)
      .where(eq(questionReports.status, "open"))
      .groupBy(questionReports.questionId)
      .having(sql`count(*) > 1`);

    for (const row of rows) {
      await db.update(questions).set({ isActive: false, updatedAt: new Date() }).where(eq(questions.id, row.questionId));
    }

    revalidatePath("/admin");
    return ok({ hidden: rows.length }, `${rows.length} questions hidden pending review`);
  });
}
