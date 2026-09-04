import Link from "next/link";
import { redirect } from "next/navigation";
import { BrainCircuit, LineChart, Sparkles, Target } from "lucide-react";
import { appConfig } from "@/lib/config";
import { getCurrentUser } from "@/lib/auth/session";

const highlights = [
  { icon: Target, title: "Practice that adapts", text: "PYQ engine, custom drills and mock tests that record every attempt." },
  { icon: LineChart, title: "Analytics you trust", text: "Accuracy, speed and mistake patterns computed from your real attempts." },
  { icon: BrainCircuit, title: "Revision on autopilot", text: "Spaced repetition queues built from what you actually got wrong." },
];

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (user) redirect(user.onboardingCompleted ? "/dashboard" : "/onboarding");

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden overflow-hidden bg-[#0d1020] p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div
          aria-hidden
          className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-indigo-600/30 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-32 -right-16 h-96 w-96 rounded-full bg-violet-600/20 blur-3xl"
        />
        <Link href="/" className="relative z-10 inline-flex items-center gap-2.5 text-lg font-semibold">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500 text-white">
            <Sparkles className="h-5 w-5" />
          </span>
          {appConfig.name}
        </Link>

        <div className="relative z-10 max-w-md">
          <h1 className="text-4xl font-semibold leading-tight tracking-tight text-balance">
            Your JEE preparation, finally in one system.
          </h1>
          <p className="mt-4 text-white/70">
            Every question you attempt feeds your analytics. Every mistake becomes a revision card. Every plan is
            built from data, not guesswork.
          </p>
          <ul className="mt-10 space-y-5">
            {highlights.map((item) => (
              <li key={item.title} className="flex gap-4">
                <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/15">
                  <item.icon className="h-5 w-5 text-indigo-300" aria-hidden />
                </span>
                <div>
                  <p className="font-medium">{item.title}</p>
                  <p className="text-sm text-white/60">{item.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative z-10 text-xs text-white/40">
          Demo question bank included. Import your own licensed PYQ dataset any time.
        </p>
      </div>

      <main id="main" className="flex items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-md">{children}</div>
      </main>
    </div>
  );
}
