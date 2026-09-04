import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { questions } from "@/lib/db/schema";
import { importQuestionFile } from "@/lib/actions/admin";
import { getBankStats } from "@/lib/questions/service";
import { requireUserId } from "@/lib/auth/session";

/**
 * Dev-only harness that drives the real admin import action over HTTP so the
 * CSV/JSON pipeline (validation, dedupe, taxonomy creation) can be exercised
 * without a browser. Returns 404 outside development.
 */
export async function GET(request: Request) {
  if (process.env.NODE_ENV !== "development") return new NextResponse("Not found", { status: 404 });

  await requireUserId();
  await getDb();
  const url = new URL(request.url);
  const mode = url.searchParams.get("mode") ?? "dry";

  const csv = `exam,year,subject,chapter,topic,question_type,difficulty,question_text,options,correct_answer,tolerance,solution,concepts,tags,source
jee-main,,physics,units-and-measurement,,mcq,easy,"Import harness: the dimensional formula of impulse is:","[M L T^-1] | [M L^2 T^-1] | [M L T^-2] | [M L^2 T^-2]",A,,"Impulse equals force times time.",dimensions|impulse,mechanics,Import harness
jee-main,,chemistry,mole-concept,,numerical,medium,"Import harness: how many moles are in 36 g of water?",,2.0,0.05,"36 / 18 = 2 moles",mole,,Import harness
jee-main,,physics,units-and-measurement,,mcq,easy,"",A,A,,,,,Import harness`;

  if (mode === "cleanup") {
    const db = await getDb();
    const removed = await db
      .delete(questions)
      .where(eq(questions.source, "Import harness"))
      .returning({ id: questions.id });
    return NextResponse.json({ step: "cleanup", removed: removed.length, bank: await getBankStats() });
  }

  const before = await getBankStats();
  const dry = await importQuestionFile({ filename: "harness.csv", format: "csv", content: csv, dryRun: true });

  if (mode === "dry") {
    return NextResponse.json({ step: "validate-only", before, dry });
  }

  const first = await importQuestionFile({ filename: "harness.csv", format: "csv", content: csv });
  const second = await importQuestionFile({ filename: "harness.csv", format: "csv", content: csv });
  const after = await getBankStats();

  return NextResponse.json({
    before,
    validation: dry.ok ? dry.data : dry,
    firstImport: first.ok ? first.data : first,
    secondImportShouldBeAllDuplicates: second.ok ? second.data : second,
    after,
  });
}
