"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { primaryNav, secondaryNav } from "@/lib/navigation";
import { appConfig } from "@/lib/config";

function isActive(pathname: string, href: string, exact?: boolean) {
  return exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}

export function Sidebar({ examLabel, daysLeft }: { examLabel?: string; daysLeft?: number | null }) {
  const pathname = usePathname();

  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-[76px] flex-col border-r border-line bg-surface md:flex lg:w-[252px]">
      <div className="flex h-16 items-center gap-2.5 px-4 lg:px-5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand text-white">
          <Sparkles className="h-5 w-5" aria-hidden />
        </span>
        <span className="hidden text-[15px] font-semibold tracking-tight lg:block">{appConfig.name}</span>
      </div>

      <nav className="scrollbar-thin flex-1 space-y-1 overflow-y-auto px-2.5 py-3 lg:px-3" aria-label="Main">
        {primaryNav.map((item) => {
          const active = isActive(pathname, item.href, item.exact);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              title={item.label}
              className={cn(
                "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                "justify-center lg:justify-start",
                active
                  ? "bg-brand-soft text-brand dark:text-indigo-200"
                  : "text-fg-muted hover:bg-surface-3 hover:text-fg",
              )}
            >
              <item.icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
              <span className="hidden lg:block">{item.label}</span>
            </Link>
          );
        })}

        <div className="my-3 border-t border-line" />

        {secondaryNav.map((item) => {
          const active = isActive(pathname, item.href, item.exact);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              title={item.label}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                "justify-center lg:justify-start",
                active
                  ? "bg-brand-soft text-brand dark:text-indigo-200"
                  : "text-fg-muted hover:bg-surface-3 hover:text-fg",
              )}
            >
              <item.icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
              <span className="hidden lg:block">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {examLabel && typeof daysLeft === "number" ? (
        <div className="hidden p-3 lg:block">
          <Link
            href="/planner/exams"
            className="block rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 p-4 text-white transition-transform hover:-translate-y-0.5"
          >
            <p className="text-[11px] font-medium uppercase tracking-wider text-white/70">{examLabel}</p>
            <p className="mt-1 text-2xl font-semibold leading-none">
              {daysLeft} <span className="text-sm font-normal text-white/80">days left</span>
            </p>
          </Link>
        </div>
      ) : null}
    </aside>
  );
}
