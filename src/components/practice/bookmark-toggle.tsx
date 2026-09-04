"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Star } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { toggleBookmark } from "@/lib/actions/practice";
import { cn } from "@/lib/utils/cn";

export function BookmarkToggle({
  questionId,
  initial,
  withLabel,
  refreshOnRemove,
}: {
  questionId: string;
  initial: boolean;
  withLabel?: boolean;
  refreshOnRemove?: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [bookmarked, setBookmarked] = React.useState(initial);
  const [pending, setPending] = React.useState(false);

  const onToggle = async () => {
    setPending(true);
    const next = !bookmarked;
    setBookmarked(next);
    const result = await toggleBookmark("question", questionId);
    setPending(false);
    if (!result.ok) {
      setBookmarked(!next);
      toast({ title: result.error, tone: "error" });
      return;
    }
    if (!next && refreshOnRemove) router.refresh();
  };

  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={pending}
      aria-pressed={bookmarked}
      aria-label={bookmarked ? "Remove bookmark" : "Bookmark question"}
      className={cn(
        "relative z-10 inline-flex items-center gap-1.5 rounded-lg p-2 text-sm transition-colors",
        bookmarked ? "text-amber-500" : "text-fg-subtle hover:bg-surface-3 hover:text-fg",
      )}
    >
      <Star className={cn("h-4 w-4", bookmarked && "fill-current")} />
      {withLabel ? <span>{bookmarked ? "Saved" : "Save"}</span> : null}
    </button>
  );
}
