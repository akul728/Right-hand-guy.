"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { saveRevisionItem } from "@/lib/actions/learn";

export function AddToRevisionButton({
  title,
  subjectId,
  chapterId,
  itemType = "chapter",
  variant = "outline",
  label = "Add to revision",
}: {
  title: string;
  subjectId?: string | null;
  chapterId?: string | null;
  itemType?: "chapter" | "topic" | "concept" | "note";
  variant?: "primary" | "outline" | "soft" | "ghost";
  label?: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, setPending] = React.useState(false);
  const [added, setAdded] = React.useState(false);

  const add = async () => {
    setPending(true);
    const result = await saveRevisionItem({ title, subjectId, chapterId, itemType });
    setPending(false);
    if (!result.ok) {
      toast({ title: result.error, tone: "error" });
      return;
    }
    setAdded(true);
    toast({ title: "Added to your revision queue", description: "It will come back for review on a spaced schedule." });
    router.refresh();
  };

  return (
    <Button variant={variant} onClick={() => void add()} loading={pending} disabled={added}>
      <CalendarPlus className="h-4 w-4" /> {added ? "In revision queue" : label}
    </Button>
  );
}
