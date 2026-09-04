"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { startMockTest } from "@/lib/actions/mock";

export function StartPatternButton({
  patternId,
  label = "Start",
  variant = "soft",
  size = "sm",
  className,
}: {
  patternId: string;
  label?: string;
  variant?: "primary" | "soft" | "outline";
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, setPending] = React.useState(false);

  const start = async () => {
    setPending(true);
    const result = await startMockTest({ patternId });
    setPending(false);
    if (!result.ok) {
      toast({ title: result.error, tone: "error" });
      return;
    }
    if (result.data.questionCount < result.data.requested) {
      toast({
        title: `Paper shortened to ${result.data.questionCount} of ${result.data.requested} questions`,
        description: "Your bank could not supply the full pattern — nothing was duplicated to pad it out.",
        tone: "warning",
      });
    }
    router.push(`/practice/session/${result.data.sessionId}`);
  };

  return (
    <Button variant={variant} size={size} className={className} loading={pending} onClick={() => void start()}>
      <Play className="h-4 w-4" /> {label}
    </Button>
  );
}
