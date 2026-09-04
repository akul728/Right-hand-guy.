"use client";

import * as React from "react";
import { Download, FileJson } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { exportMyData } from "@/lib/actions/profile";

/** Downloads everything this account owns as a JSON file, generated on demand. */
export function DataExportButton({ variant = "outline" }: { variant?: "outline" | "soft" | "ghost" }) {
  const { toast } = useToast();
  const [pending, setPending] = React.useState(false);

  const run = async () => {
    setPending(true);
    const result = await exportMyData();
    setPending(false);
    if (!result.ok) {
      toast({ title: result.error, tone: "error" });
      return;
    }

    const blob = new Blob([JSON.stringify(result.data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `jee-study-os-export-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);

    const counts = result.data as Record<string, unknown>;
    const attempts = Array.isArray(counts.questionAttempts) ? counts.questionAttempts.length : 0;
    toast({
      title: "Export downloaded",
      description: `${attempts} attempts and all of your notes, tasks and settings.`,
      tone: "success",
    });
  };

  return (
    <Button variant={variant} onClick={() => void run()} loading={pending}>
      {pending ? <FileJson className="h-4 w-4" /> : <Download className="h-4 w-4" />} Export my data
    </Button>
  );
}
