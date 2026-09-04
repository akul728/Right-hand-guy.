"use client";

import * as React from "react";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { explainQuestion, type TutorReply } from "@/lib/actions/tutor";
import { cn } from "@/lib/utils/cn";

/**
 * "Explain this" — asks the tutor to walk through a question the student got
 * wrong. Falls back to the stored solution (clearly labelled) when no AI
 * provider is configured, so it never pretends a model answered.
 */
export function ExplainQuestionButton({
  questionId,
  variant = "outline",
  size = "sm",
  label = "Explain this",
  className,
}: {
  questionId: string;
  variant?: "primary" | "outline" | "soft" | "ghost";
  size?: "sm" | "md";
  label?: string;
  className?: string;
}) {
  const { toast } = useToast();
  const [reply, setReply] = React.useState<TutorReply | null>(null);
  const [pending, setPending] = React.useState(false);

  const ask = async () => {
    if (reply) {
      setReply(null);
      return;
    }
    setPending(true);
    const result = await explainQuestion(questionId);
    setPending(false);
    if (!result.ok) {
      toast({ title: result.error, tone: "error" });
      return;
    }
    setReply(result.data);
  };

  return (
    <div className={cn("w-full", className)}>
      <Button variant={variant} size={size} loading={pending} onClick={() => void ask()}>
        <Sparkles className="h-4 w-4" /> {reply ? "Hide explanation" : label}
      </Button>

      {reply ? (
        <div className="mt-3 rounded-xl border border-line bg-surface-2 p-4">
          <div className="mb-2 flex flex-wrap items-center gap-1.5">
            <Badge tone={reply.source === "ai" ? "brand" : "neutral"}>
              {reply.source === "ai" ? "AI explanation" : "Stored solution"}
            </Badge>
            {reply.model ? <span className="text-[11px] text-fg-subtle">{reply.model}</span> : null}
          </div>
          <p className="whitespace-pre-line text-sm leading-relaxed text-fg">{reply.content}</p>
          {reply.notice ? <p className="mt-2 text-[11px] text-fg-subtle">{reply.notice}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
