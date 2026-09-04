"use client";

import * as React from "react";
import Link from "next/link";
import { Bell, BellOff, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu } from "@/components/ui/dropdown";
import { cn } from "@/lib/utils/cn";

type NotificationItem = {
  id: string;
  title: string;
  body: string | null;
  href: string | null;
  createdAt: string;
  readAt: string | null;
};

export function NotificationsBell() {
  const [items, setItems] = React.useState<NotificationItem[] | null>(null);
  const [loading, setLoading] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/notifications");
      if (!res.ok) throw new Error();
      const data = (await res.json()) as { notifications: NotificationItem[] };
      setItems(data.notifications);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  const unread = (items ?? []).filter((n) => !n.readAt).length;

  const markAllRead = async () => {
    setItems((prev) => (prev ?? []).map((n) => ({ ...n, readAt: n.readAt ?? new Date().toISOString() })));
    await fetch("/api/notifications", { method: "POST" }).catch(() => undefined);
  };

  return (
    <DropdownMenu
      menuClassName="w-[320px] max-w-[calc(100vw-2rem)] p-0"
      trigger={({ toggle }) => (
        <Button
          variant="ghost"
          size="icon"
          onClick={() => {
            toggle();
            void load();
          }}
          aria-label={unread > 0 ? `${unread} unread reminders` : "Reminders"}
          className="relative"
        >
          <Bell className="h-[18px] w-[18px]" />
          {unread > 0 ? (
            <span className="absolute right-2 top-2 flex h-2 w-2 rounded-full bg-danger ring-2 ring-[var(--bg)]" />
          ) : null}
        </Button>
      )}
    >
      {(close) => (
        <div>
          <div className="flex items-center justify-between border-b border-line px-3 py-2.5">
            <p className="text-sm font-semibold">Reminders</p>
            {unread > 0 ? (
              <button
                type="button"
                onClick={() => void markAllRead()}
                className="inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline"
              >
                <Check className="h-3.5 w-3.5" /> Mark all read
              </button>
            ) : null}
          </div>
          <div className="max-h-80 overflow-y-auto scrollbar-thin">
            {loading && !items ? (
              <p className="px-3 py-6 text-center text-sm text-fg-subtle">Loading…</p>
            ) : (items ?? []).length === 0 ? (
              <div className="px-4 py-8 text-center">
                <BellOff className="mx-auto mb-2 h-5 w-5 text-fg-subtle" aria-hidden />
                <p className="text-sm text-fg-subtle">Nothing needs your attention right now.</p>
              </div>
            ) : (
              <ul className="divide-y divide-[var(--border-subtle)]">
                {(items ?? []).map((item) => {
                  const content = (
                    <div className={cn("px-3.5 py-3", !item.readAt && "bg-brand-soft/40")}>
                      <p className="text-sm font-medium text-fg">{item.title}</p>
                      {item.body ? <p className="mt-0.5 text-xs text-fg-muted">{item.body}</p> : null}
                    </div>
                  );
                  return (
                    <li key={item.id}>
                      {item.href ? (
                        <Link href={item.href} onClick={close} className="block hover:bg-surface-2">
                          {content}
                        </Link>
                      ) : (
                        content
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <div className="border-t border-line p-2">
            <Link
              href="/settings#notifications"
              onClick={close}
              className="block rounded-lg px-2 py-1.5 text-center text-xs font-medium text-fg-muted hover:bg-surface-3"
            >
              Notification settings
            </Link>
          </div>
        </div>
      )}
    </DropdownMenu>
  );
}
