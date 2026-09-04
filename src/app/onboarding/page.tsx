import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { OnboardingWizard } from "@/components/auth/onboarding-wizard";
import { getCurrentProfile } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Set up your preparation" };
export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const data = await getCurrentProfile();
  if (!data) redirect("/login");
  if (data.profile?.onboardingCompleted) redirect("/dashboard");

  return <OnboardingWizard initialName={data.profile?.name ?? data.user.name} />;
}
