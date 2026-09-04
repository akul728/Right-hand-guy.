"use client";

import * as React from "react";
import { Bot, Info, Send, Sparkles, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { askTutor } from "@/lib/actions/tutor";
import { cn } from "@/lib/utils/cn";

type Turn = { role: "user" | "assistant"; content: string; source?: "ai" | "offline"; notice?: string | null };

export function TutorChat({ aiEnabled, suggestions }: { aiEnabled: boolean; suggestions: string[] }) {
  const { toast } = useToast();
  const [turns, setTurns] = React.useState<Turn[]>([]);
  const [input, setInput] = React.useState("");
  const [pending, setPending] = React.useState(false);
  const endRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns, pending]);

  const send = async (text: string) => {
    const question = text.trim();
    if (!question || pending) return;

    const history = turns.slice(-6).map((turn) => ({ role: turn.role, content: turn.content }));
    setTurns((prev) => [...prev, { role: "user", content: question }]);
    setInput("");
    setPending(true);

    const result = await askTutor({ question, history });
    setPending(false);

    if (!result.ok) {
      toast({ title: result.error, tone: "error" });
      return;
    }
    setTurns((prev) => [
      ...prev,
      { role: "assistant", content: result.data.content, source: result.data.source, notice: result.data.notice },
    ]);
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
      <Card className="flex min-h-[60vh] flex-col overflow-hidden">
        <div className="scrollbar-thin flex-1 space-y-4 overflow-y-auto p-5">
          {turns.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-10 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-brand">
                <Sparkles className="h-6 w-6" aria-hidden />
              </span>
              <p className="mt-3 text-base font-semibold">Ask about anything in the syllabus</p>
              <p className="mt-1 max-w-sm text-sm text-fg-muted">
                {aiEnabled
                  ? "Concepts, worked reasoning, why your approach failed — ask in your own words."
                  : "No AI provider is configured, so answers are assembled from your own stored syllabus, formulas and chapter data."}
              </p>
            </div>
          ) : (
            turns.map((turn, index) => (
              <div key={index} className={cn("flex gap-3", turn.role === "user" && "flex-row-reverse")}>
                <span
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl",
                    turn.role === "user" ? "bg-surface-3 text-fg-muted" : "bg-brand-soft text-brand",
                  )}
                >
                  {turn.role === "user" ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                </span>
                <div className={cn("min-w-0 max-w-[85%]", turn.role === "user" && "text-right")}>
                  <div
                    className={cn(
                      "inline-block whitespace-pre-line rounded-2xl px-4 py-2.5 text-left text-sm leading-relaxed",
                      turn.role === "user" ? "bg-brand text-white" : "bg-surface-2 text-fg",
                    )}
                  >
                    {turn.content}
                  </div>
                  {turn.role === "assistant" ? (
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <Badge tone={turn.source === "ai" ? "brand" : "neutral"}>
                        {turn.source === "ai" ? "AI generated" : "From your stored data"}
                      </Badge>
                      {turn.notice ? <span className="text-[11px] text-fg-subtle">{turn.notice}</span> : null}
                    </div>
                  ) : null}
                </div>
              </div>
            ))
          )}
          {pending ? (
            <div className="flex gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                <Bot className="h-4 w-4" />
              </span>
              <div className="skeleton h-16 w-56 rounded-2xl" />
            </div>
          ) : null}
          <div ref={endRef} />
        </div>

        <form
          className="border-t border-line p-3"
          onSubmit={(event) => {
            event.preventDefault();
            void send(input);
          }}
        >
          <div className="flex items-end gap-2">
            <Textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void send(input);
                }
              }}
              rows={2}
              placeholder="e.g. Why does the moment of inertia change when the axis moves?"
              aria-label="Your question"
              className="resize-none"
            />
            <Button type="submit" size="icon" aria-label="Send" disabled={pending || !input.trim()}>
              <Send className="h-4 w-4" />
            </Button>
          </div>
          <p className="mt-1.5 text-[11px] text-fg-subtle">Enter to send · Shift+Enter for a new line</p>
        </form>
      </Card>

      <div className="space-y-4">
        <Card className="p-5">
          <p className="text-sm font-semibold">Try asking</p>
          <div className="mt-3 space-y-1.5">
            {suggestions.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => void send(suggestion)}
                disabled={pending}
                className="w-full rounded-xl border border-line p-3 text-left text-xs leading-relaxed text-fg-muted transition-colors hover:border-line-strong hover:bg-surface-2 hover:text-fg disabled:opacity-50"
              >
                {suggestion}
              </button>
            ))}
          </div>
        </Card>

        <Card className={cn("p-4", !aiEnabled && "border-amber-200 bg-amber-50/60 dark:border-amber-500/30 dark:bg-amber-500/5")}>
          <p className="flex items-start gap-2 text-xs leading-relaxed text-fg-muted">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            {aiEnabled ? (
              <>
                Answers come from a language model and can be wrong. Check anything surprising against your textbook —
                and never treat a generated question as a real past paper.
              </>
            ) : (
              <>
                AI is switched off on this deployment. Set <code className="font-mono">AI_API_KEY</code> (plus optional{" "}
                <code className="font-mono">AI_BASE_URL</code> and <code className="font-mono">AI_MODEL</code>) to enable
                full explanations. Until then, answers are built from your own stored chapters and formulas.
              </>
            )}
          </p>
        </Card>
      </div>
    </div>
  );
}
