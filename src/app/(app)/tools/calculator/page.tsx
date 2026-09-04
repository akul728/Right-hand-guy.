import type { Metadata } from "next";
import { requireOnboardedUser } from "@/lib/auth/session";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { ScientificCalculator } from "@/components/tools/calculator-panel";

export const metadata: Metadata = { title: "Scientific calculator" };
export const dynamic = "force-dynamic";

export default async function CalculatorPage() {
  await requireOnboardedUser();
  return (
    <>
      <PageHeader
        eyebrow="Tools"
        title="Scientific calculator"
        description="Trigonometry, logs, powers and constants — the same panel is available anywhere with the calculator shortcut."
        backHref="/tools"
        backLabel="Tools"
      />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,420px)_1fr]">
        <ScientificCalculator />
        <Card className="p-5">
          <p className="text-sm font-semibold">A word of warning</p>
          <p className="mt-2 text-sm leading-relaxed text-fg-muted">
            JEE Main and Advanced do not allow calculators. Use this for checking numerical answers while you learn, not
            as a crutch during timed practice — the exam expects you to estimate and approximate quickly.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-fg-muted">
            Angles are evaluated in radians unless you switch the DEG toggle. Use ANS to reuse the previous result.
          </p>
        </Card>
      </div>
    </>
  );
}
