"use client";

import * as React from "react";
import Link from "next/link";
import { Bell, Flame, LogOut, Menu, Moon, Search, Settings, Shield, Sun, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, MenuItem } from "@/components/ui/dropdown";
import { useTheme } from "@/components/theme-provider";
import { GlobalSearch } from "./global-search";
import { NotificationsBell } from "./notifications-bell";
import { signOutAction } from "@/lib/actions/auth";
import { cn } from "@/lib/utils/cn";

export function Topbar({
  name,
  email,
  role,
  streak,
}: {
  name: string;
  email: string;
  role: string;
  streak: number;
}) {
  const { theme, setTheme } = useTheme();
  const [searchOpen, setSearchOpen] = React.useState(false);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const initials = name
    .split(" ")
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const cycleTheme = () => setTheme(theme === "dark" ? "light" : theme === "light" ? "system" : "dark");

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line bg-bg/85 backdrop-blur-lg">
        <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
          <Link href="/dashboard" className="flex items-center gap-2 md:hidden">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-sm font-bold text-white">
              J
            </span>
          </Link>

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="group flex h-10 flex-1 items-center gap-2.5 rounded-xl border border-line bg-surface px-3 text-left text-sm text-fg-subtle transition-colors hover:border-line-strong sm:max-w-md"
            aria-label="Search everything"
          >
            <Search className="h-4 w-4 shrink-0" aria-hidden />
            <span className="truncate">Search questions, notes, chapters…</span>
            <kbd className="ml-auto hidden rounded border border-line px-1.5 py-0.5 font-mono text-[10px] text-fg-subtle sm:block">
              ⌘K
            </kbd>
          </button>

          <div className="ml-auto flex items-center gap-1.5">
            {streak > 0 ? (
              <Link
                href="/planner/habits"
                className="hidden items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1.5 text-sm font-semibold text-amber-700 dark:bg-amber-500/10 dark:text-amber-300 sm:flex"
                title={`${streak} day study streak`}
              >
                <Flame className="h-4 w-4" aria-hidden />
                {streak}
              </Link>
            ) : null}

            <NotificationsBell />

            <Button
              variant="ghost"
              size="icon"
              onClick={cycleTheme}
              aria-label={`Theme: ${theme}. Click to change`}
              title={`Theme: ${theme}`}
            >
              <Sun className={cn("h-[18px] w-[18px]", theme === "dark" && "hidden")} />
              <Moon className={cn("h-[18px] w-[18px]", theme !== "dark" && "hidden")} />
            </Button>

            <DropdownMenu
              trigger={({ toggle }) => (
                <button
                  type="button"
                  onClick={toggle}
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-sm font-semibold text-brand transition-transform hover:scale-105 dark:text-indigo-200"
                  aria-label="Account menu"
                >
                  {initials || <User className="h-4 w-4" />}
                </button>
              )}
            >
              {() => (
                <div>
                  <div className="border-b border-line px-3 py-2.5">
                    <p className="truncate text-sm font-semibold text-fg">{name}</p>
                    <p className="truncate text-xs text-fg-subtle">{email}</p>
                  </div>
                  <div className="py-1">
                    <Link href="/profile">
                      <MenuItem icon={User}>Profile</MenuItem>
                    </Link>
                    <Link href="/settings">
                      <MenuItem icon={Settings}>Settings</MenuItem>
                    </Link>
                    {role === "admin" ? (
                      <Link href="/admin">
                        <MenuItem icon={Shield}>Admin</MenuItem>
                      </Link>
                    ) : null}
                    <Link href="/more" className="md:hidden">
                      <MenuItem icon={Menu}>All sections</MenuItem>
                    </Link>
                  </div>
                  <form action={signOutAction} className="border-t border-line pt-1">
                    <MenuItem icon={LogOut} destructive type="submit">
                      Sign out
                    </MenuItem>
                  </form>
                </div>
              )}
            </DropdownMenu>
          </div>
        </div>
      </header>

      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}

export { Bell };
