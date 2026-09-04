import type { Metadata } from "next";
import { requireOnboardedUser } from "@/lib/auth/session";
import { getTaxonomy, getQuestionCounts } from "@/lib/questions/service";
import { PageHeader } from "@/components/layout/page-header";
import { MockBuilder, type BuilderSubject } from "@/components/practice/mock-builder";

export const metadata: Metadata = { title: "Custom mock test" };
export const dynamic = "force-dynamic";

export default async function NewMockPage() {
  await requireOnboardedUser();
  const taxonomy = await getTaxonomy();

  const subjects: BuilderSubject[] = await Promise.all(
    taxonomy.subjects.map(async (subject) => ({
      code: subject.code,
      name: subject.name,
      available: await getQuestionCounts({ subject: subject.code }),
    })),
  );

  return (
    <>
      <PageHeader
        eyebrow="Mock tests"
        title="Build a custom paper"
        description="Set the sections, timing and marking scheme. The paper is assembled from your question bank."
        backHref="/practice/mock"
        backLabel="Mock tests"
      />
      <MockBuilder subjects={subjects} />
    </>
  );
}
