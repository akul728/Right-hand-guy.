import type { Metadata } from "next";
import { requireOnboardedUser } from "@/lib/auth/session";
import { PageHeader } from "@/components/layout/page-header";
import { ReadingSpeedTest } from "@/components/tools/reading-speed-test";

export const metadata: Metadata = { title: "Reading speed test" };
export const dynamic = "force-dynamic";

export default async function ReadingSpeedPage() {
  await requireOnboardedUser();
  return (
    <>
      <PageHeader
        eyebrow="Tools"
        title="Reading speed test"
        description="How quickly you get through technical prose — the hidden constraint in long comprehension questions."
        backHref="/tools"
        backLabel="Tools"
      />
      <ReadingSpeedTest />
    </>
  );
}
