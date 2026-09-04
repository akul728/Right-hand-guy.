import type { Metadata } from "next";
import { requireOnboardedUser } from "@/lib/auth/session";
import { buildStudyPlan } from "@/lib/analytics/study-plan";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { StudyPlanView } from "@/components/planner/study-plan-view";

export const metadata: Metadata = { title: "Study plan" };
export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function StudyPlanPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireOnboardedUser();
  const params = await searchParams;
  const raw = Array.isArray(params.days) ? params.days[0] : params.days;
  const horizon = [7, 14, 30].includes(Number(raw)) ? Number(raw) : 7;

  const plan = await buildStudyPlan(user.id, horizon);

  return (
    <>
      <PageHeader
        eyebrow="Planner"
        title="Study plan"
        description="Built from your timetable, your weakest chapters and what is due for revision — not from a template."
        backHref="/planner"
        backLabel="Planner"
      />

      <Card className="mb-5 p-4">
        <p className="text-sm font-medium">{plan.summary}</p>
        {plan.daysToExam !== null ? (
          <p className="mt-1 text-xs text-fg-muted">
            {plan.daysToExam} days until {plan.examName}.
          </p>
        ) : (
          <p className="mt-1 text-xs text-fg-muted">
            Add your exam date in the countdown page and the plan will work backwards from it.
          </p>
        )}
      </Card>

      <StudyPlanView days={plan.days} horizon={horizon} />
    </>
  );
}
