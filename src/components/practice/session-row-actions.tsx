"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { abandonSession } from "@/lib/actions/practice";

export function SessionRowActions({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [open, setOpen] = React.useState(false);
  const [pending, setPending] = React.useState(false);

  const discard = async () => {
    setPending(true);
    const result = await abandonSession(sessionId);
    setPending(false);
    setOpen(false);
    if (!result.ok) toast({ title: result.error, tone: "error" });
    else {
      toast({ title: "Session discarded" });
      router.refresh();
    }
  };

  return (
    <>
      <Button variant="ghost" size="icon-sm" onClick={() => setOpen(true)} aria-label="Discard session">
        <Trash2 className="h-4 w-4" />
      </Button>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        onConfirm={() => void discard()}
        loading={pending}
        destructive
        title="Discard this session?"
        confirmLabel="Discard"
        message="Answers you already submitted stay in your analytics, but the session itself will be closed."
      />
    </>
  );
}
