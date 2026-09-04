import Link from "next/link";
import { cn } from "@/lib/utils/cn";
import { Card } from "@/components/ui/card";
import type { ToolCard } from "@/lib/navigation";

export function ToolGrid({ tools, className }: { tools: ToolCard[]; className?: string }) {
  return (
    <div className={cn("grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4", className)}>
      {tools.map((tool) => (
        <Link key={tool.href + tool.title} href={tool.href} className="group focus-visible:outline-none">
          <Card
            interactive
            className="flex h-full flex-col gap-2 p-4 group-focus-visible:ring-2 group-focus-visible:ring-[var(--ring)]"
          >
            <span
              className={cn(
                "flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br",
                tool.accent,
              )}
            >
              <tool.icon className="h-5 w-5" aria-hidden />
            </span>
            <span className="text-sm font-semibold text-fg">{tool.title}</span>
            <span className="line-clamp-2 text-xs leading-relaxed text-fg-muted">{tool.description}</span>
          </Card>
        </Link>
      ))}
    </div>
  );
}
