import Link from "next/link";
import { WifiOff } from "lucide-react";
import { buttonStyles } from "@/components/ui/button";

export const metadata = { title: "Offline" };

export default function OfflinePage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-3 text-fg-muted">
        <WifiOff className="h-6 w-6" aria-hidden />
      </span>
      <h1 className="text-2xl font-semibold">You&apos;re offline</h1>
      <p className="mt-2 max-w-sm text-sm text-fg-muted">
        Timers and the calculator keep working offline. Anything that needs your saved data will load again once you
        reconnect.
      </p>
      <div className="mt-6 flex gap-2">
        <Link href="/tools/pomodoro" className={buttonStyles({ variant: "outline" })}>
          Open Pomodoro
        </Link>
        <Link href="/dashboard" className={buttonStyles({})}>
          Try again
        </Link>
      </div>
    </div>
  );
}
