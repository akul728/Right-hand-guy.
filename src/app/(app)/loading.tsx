import { Skeleton } from "@/components/ui/states";

/**
 * Shown while any signed-in page streams its data. It mirrors the common
 * layout — page header, a stat strip and two columns — so the shell does not
 * jump when the real content arrives.
 */
export default function AppLoading() {
  return (
    <div className="animate-in space-y-5" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading your data…</span>

      <div className="space-y-2">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-8 w-72 max-w-full" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-24" />
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          <Skeleton className="h-64" />
          <Skeleton className="h-48" />
        </div>
        <div className="space-y-5">
          <Skeleton className="h-40" />
          <Skeleton className="h-56" />
        </div>
      </div>
    </div>
  );
}
