"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { toggleBookmark } from "@/lib/actions/practice";
import { cn } from "@/lib/utils/cn";

/**
 * Un-stars a saved formula from the saved list. Optimistic, and refreshes so
 * the row disappears once the server confirms.
 */
export function FormulaBookmarkToggle({ formulaId, title }: { formulaId: string; title: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [saved, setSaved] = React.useState(true);
  const [pending, setPending] = React.useState(false);

  const toggle = async () => {
    setPending(true);
    const next = !saved;
    setSaved(next);
    const result = await toggleBookmark("formula", formulaId, title);
    setPending(false);
    if (!result.ok) {
      setSaved(!next);
      toast({ title: result.error, tone: "error" });
      return;
    }
    toast({ title: next ? "Formula saved" : "Removed from saved" });
    router.refresh();
  };

  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={saved ? "Remove from saved" : "Save formula"}
      aria-pressed={saved}
      disabled={pending}
      onClick={() => void toggle()}
    >
      <Star className={cn("h-4 w-4", saved && "fill-current text-amber-500")} />
    </Button>
  );
}
