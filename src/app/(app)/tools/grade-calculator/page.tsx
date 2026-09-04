import type { Metadata } from "next";
import { requireOnboardedUser } from "@/lib/auth/session";
import { PageHeader } from "@/components/layout/page-header";
import { GradeCalculator } from "@/components/tools/grade-calculator";

export const metadata: Metadata = { title: "Grade calculator" };
export const dynamic = "force-dynamic";

export default async function GradeCalculatorPage() {
  await requireOnboardedUser();
  return (
    <>
      <PageHeader
        eyebrow="Tools"
        title="Grade calculator"
        description="Weighted percentage across your school and coaching tests, plus what you still need for a target."
        backHref="/tools"
        backLabel="Tools"
      />
      <GradeCalculator />
    </>
  );
}
