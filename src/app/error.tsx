"use client";

import { useEffect } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // eslint-disable-next-line no-console
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-6 text-center">
      <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400">
        <AlertTriangle className="h-6 w-6" aria-hidden />
      </span>
      <h1 className="text-2xl font-semibold">Something broke on our side</h1>
      <p className="mt-2 max-w-md text-sm text-fg-muted">
        The page failed to load. Your saved data is safe — try again, and if it keeps happening check the server logs.
      </p>
      {error.digest ? <p className="mt-2 font-mono text-xs text-fg-subtle">Ref: {error.digest}</p> : null}
      <Button className="mt-6" onClick={reset}>
        Try again
      </Button>
    </div>
  );
}
