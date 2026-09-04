import Link from "next/link";
import { Compass } from "lucide-react";
import { buttonStyles } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-soft text-brand">
        <Compass className="h-6 w-6" aria-hidden />
      </span>
      <h1 className="text-3xl font-semibold">Page not found</h1>
      <p className="mt-2 max-w-sm text-sm text-fg-muted">
        The page you were looking for doesn&apos;t exist or has moved.
      </p>
      <div className="mt-6 flex gap-2">
        <Link href="/dashboard" className={buttonStyles({})}>
          Go to dashboard
        </Link>
        <Link href="/practice" className={buttonStyles({ variant: "outline" })}>
          Start practising
        </Link>
      </div>
    </div>
  );
}
