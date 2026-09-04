import type { Metadata } from "next";
import { requireOnboardedUser } from "@/lib/auth/session";
import { getHabitBoard } from "@/lib/queries/planner";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { HabitTracker } from "@/components/planner/habit-tracker";

export const metadata: Metadata = { title: "Habits" };
export const dynamic = "force-dynamic";

export default async function HabitsPage() {
  const user = await requireOnboardedUser();
  const board = await getHabitBoard(user.id, 28);

  return (
    <>
      <PageHeader
        eyebrow="Planner"
        title="Habit tracker"
        description="Some habits tick themselves when you actually do the work — solving questions, revising, finishing a mock."
        backHref="/planner"
        backLabel="Planner"
      />

      <HabitTracker
        dates={board.dates}
        habits={board.habits.map((habit) => ({
          id: habit.id,
          key: habit.key,
          name: habit.name,
          color: habit.color,
          icon: habit.icon,
          targetPerWeek: habit.targetPerWeek,
          completedDates: [...habit.completed],
          completedCount: habit.completedCount,
          last7: habit.last7,
          streak: habit.streak,
        }))}
      />

      <Card className="mt-5 p-4">
        <p className="text-xs leading-relaxed text-fg-muted">
          Targets are capped at seven days a week and there is no reward for studying through the night. Streaks here
          measure consistency, not sacrifice — a rest day does not undo your progress.
        </p>
      </Card>
    </>
  );
}
