import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils/cn";
import { buttonStyles } from "./button";

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  actionHref,
  action,
  className,
  compact,
}: {
  icon?: React.ElementType;
  title: string;
  description?: React.ReactNode;
  actionLabel?: string;
  actionHref?: string;
  action?: React.ReactNode;
  className?: string;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-surface-2/60 text-center",
        compact ? "px-4 py-8" : "px-6 py-14",
        className,
      )}
    >
      {Icon ? (
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-brand">
          <Icon className="h-6 w-6" aria-hidden />
        </div>
      ) : null}
      <h3 className="text-base font-semibold text-fg">{title}</h3>
      {description ? <p className="mt-1.5 max-w-md text-sm text-fg-muted">{description}</p> : null}
      {actionHref && actionLabel ? (
        <Link href={actionHref} className={buttonStyles({ className: "mt-5" })}>
          {actionLabel}
        </Link>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton rounded-xl", className)} />;
}

export function CardSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-5">
      <Skeleton className="h-5 w-1/3" />
      <div className="mt-4 space-y-2.5">
        {Array.from({ length: rows }).map((_, i) => (
          <Skeleton key={i} className="h-4 w-full" />
        ))}
      </div>
    </div>
  );
}

export function ErrorState({
  title = "Something went wrong",
  description,
  retry,
}: {
  title?: string;
  description?: string;
  retry?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-red-200 bg-red-50/60 p-6 text-center dark:border-red-500/30 dark:bg-red-500/5">
      <h3 className="text-base font-semibold text-red-700 dark:text-red-300">{title}</h3>
      {description ? <p className="mt-1 text-sm text-red-600/90 dark:text-red-300/80">{description}</p> : null}
      {retry ? <div className="mt-4 flex justify-center">{retry}</div> : null}
    </div>
  );
}
