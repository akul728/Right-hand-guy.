"use client";

import * as React from "react";
import { cn } from "@/lib/utils/cn";

/** Lightweight accessible dropdown menu (click + Escape + outside close). */
export function DropdownMenu({
  trigger,
  children,
  align = "end",
  className,
  menuClassName,
}: {
  trigger: (props: { open: boolean; toggle: () => void }) => React.ReactNode;
  children: React.ReactNode | ((close: () => void) => React.ReactNode);
  align?: "start" | "end";
  className?: string;
  menuClassName?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className={cn("relative", className)}>
      {trigger({ open, toggle: () => setOpen((v) => !v) })}
      {open ? (
        <div
          role="menu"
          className={cn(
            "animate-pop absolute z-50 mt-2 min-w-[190px] overflow-hidden rounded-xl border border-line bg-surface p-1 shadow-[var(--shadow-pop)]",
            align === "end" ? "right-0" : "left-0",
            menuClassName,
          )}
        >
          {typeof children === "function" ? children(() => setOpen(false)) : children}
        </div>
      ) : null}
    </div>
  );
}

export function MenuItem({
  icon: Icon,
  children,
  onClick,
  destructive,
  className,
  type = "button",
}: {
  icon?: React.ElementType;
  children: React.ReactNode;
  onClick?: () => void;
  destructive?: boolean;
  className?: string;
  type?: "button" | "submit";
}) {
  return (
    <button
      type={type}
      role="menuitem"
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition-colors",
        destructive ? "text-danger hover:bg-red-50 dark:hover:bg-red-500/10" : "text-fg hover:bg-surface-3",
        className,
      )}
    >
      {Icon ? <Icon className="h-4 w-4 shrink-0" aria-hidden /> : null}
      {children}
    </button>
  );
}
