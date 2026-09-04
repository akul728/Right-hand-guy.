import type { Metadata } from "next";
import { requireOnboardedUser } from "@/lib/auth/session";
import { getExams } from "@/lib/queries/planner";
import { PageHeader } from "@/components/layout/page-header";
import { ExamCountdowns } from "@/components/planner/exam-countdowns";

export const metadata: Metadata = { title: "Exam countdown" };
export const dynamic = "force-dynamic";

export default async function ExamsPage() {
  const user = await requireOnboardedUser();
  const exams = await getExams(user.id);

  return (
    <>
      <PageHeader
        eyebrow="Planner"
        title="Exam countdown"
        description="Every plan in the app works backwards from these dates."
        backHref="/planner"
        backLabel="Planner"
      />
      <ExamCountdowns exams={exams} />
    </>
  );
}
