import type { Metadata } from "next";
import { requireOnboardedUser } from "@/lib/auth/session";
import { PageHeader } from "@/components/layout/page-header";
import { PaperTimer } from "@/components/tools/paper-timer";

export const metadata: Metadata = { title: "Paper timer" };
export const dynamic = "force-dynamic";

export default async function PaperTimerPage() {
  await requireOnboardedUser();
  return (
    <>
      <PageHeader
        eyebrow="Tools"
        title="Paper timer"
        description="Exam-length countdown with section pacing, for when you are solving from a physical paper."
        backHref="/tools"
        backLabel="Tools"
      />
      <PaperTimer />
    </>
  );
}
