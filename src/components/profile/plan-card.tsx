import { Check, Sparkles } from "lucide-react";
import { Card, SectionHeading } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ProgressBar } from "@/components/ui/progress";
import { PLAN_LABEL, PLAN_LIMITS, type AiQuota } from "@/lib/plan";
import { PLANS, type Plan } from "@/lib/config";
import { cn } from "@/lib/utils/cn";

/**
 * Shows the account's tier and its real, enforced allowances. Deliberately has
 * no upgrade button: this build has no payments, and pretending otherwise would
 * be a dead end for the user.
 */
export function PlanCard({ plan, quota, aiEnabled }: { plan: Plan; quota: AiQuota; aiEnabled: boolean }) {
  const limits = PLAN_LIMITS[plan];

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SectionHeading title="Plan and allowances" className="mb-0" />
        <Badge tone={plan === "free" ? "neutral" : "success"}>{PLAN_LABEL[plan]}</Badge>
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between text-sm">
          <span className="flex items-center gap-1.5 text-fg-muted">
            <Sparkles className="h-3.5 w-3.5" aria-hidden /> AI requests today
          </span>
          <span className="font-medium tabular-nums">
            {quota.used} / {quota.limit}
          </span>
        </div>
        <ProgressBar value={quota.used} max={quota.limit} className="mt-2" />
        <p className="mt-1.5 text-xs text-fg-subtle">
          {aiEnabled
            ? `${quota.remaining} left today. The allowance resets at midnight; offline explanations built from your own notes and formulas are always free.`
            : "No AI provider is configured on this deployment, so nothing is being counted. Explanations fall back to your stored syllabus data."}
        </p>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {[
          { label: "Import rows per file", value: limits.importRowsPerFile.toLocaleString() },
          { label: "Questions per mock", value: limits.mockQuestionsMax },
          { label: "Mind maps", value: limits.mindMapsMax },
        ].map((item) => (
          <div key={item.label} className="rounded-xl border border-line p-3">
            <p className="text-sm font-semibold tabular-nums">{item.value}</p>
            <p className="text-xs text-fg-subtle">{item.label}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-3">
        {PLANS.map((tier) => (
          <div
            key={tier}
            className={cn(
              "rounded-xl border p-3",
              tier === plan ? "border-brand bg-brand-soft" : "border-line",
            )}
          >
            <p className="flex items-center gap-1.5 text-sm font-semibold">
              {tier === plan ? <Check className="h-3.5 w-3.5 text-brand" aria-hidden /> : null}
              {PLAN_LABEL[tier]}
            </p>
            <p className="mt-1 text-xs text-fg-muted">
              {PLAN_LIMITS[tier].aiRequestsPerDay} AI requests/day
            </p>
          </div>
        ))}
      </div>

      <p className="mt-4 text-xs leading-relaxed text-fg-subtle">
        Every study feature — practice, mocks, analytics, notes, flashcards, planner — is on the free tier and always
        will be in this build. Tiers only meter things that cost money to run. There is no billing in this app.
      </p>
    </Card>
  );
}
