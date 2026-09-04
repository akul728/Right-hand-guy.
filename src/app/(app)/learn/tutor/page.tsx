import type { Metadata } from "next";
import { requireOnboardedUser } from "@/lib/auth/session";
import { isAiConfigured } from "@/lib/ai/client";
import { getWeakAreas } from "@/lib/analytics/stats";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { TutorChat } from "@/components/learn/tutor-chat";

export const metadata: Metadata = { title: "Study assistant" };
export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function TutorPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireOnboardedUser();
  const params = await searchParams;
  const topic = Array.isArray(params.topic) ? params.topic[0] : params.topic;

  const aiEnabled = isAiConfigured();
  const weak = await getWeakAreas(user.id, 2);

  const suggestions = [
    topic ? `Explain ${topic} from first principles.` : "Explain rotational motion from first principles.",
    ...weak.map((chapter) => `Why do students lose marks in ${chapter.chapterName}?`),
    "What is the fastest way to check my answer in a numerical question?",
    "Give me a 20-minute revision plan for chemical equilibrium.",
  ].slice(0, 5);

  return (
    <>
      <PageHeader
        eyebrow="Learn"
        title="Study assistant"
        description="Ask for an explanation, a plan or a sanity check on your reasoning."
        backHref="/learn"
        backLabel="Learn"
        actions={<Badge tone={aiEnabled ? "success" : "warning"}>{aiEnabled ? "AI enabled" : "Offline mode"}</Badge>}
      />
      <TutorChat aiEnabled={aiEnabled} suggestions={suggestions} />
    </>
  );
}
