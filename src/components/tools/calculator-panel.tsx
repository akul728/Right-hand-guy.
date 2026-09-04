"use client";

import * as React from "react";
import { Delete } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Segmented } from "@/components/ui/tabs";
import { cn } from "@/lib/utils/cn";
import { evaluateExpression, formatResult, type AngleMode } from "@/lib/utils/calculator";

const KEYS: { label: string; value?: string; action?: "clear" | "back" | "equals"; variant?: "fn" | "op" | "eq" }[] = [
  { label: "sin", value: "sin(", variant: "fn" },
  { label: "cos", value: "cos(", variant: "fn" },
  { label: "tan", value: "tan(", variant: "fn" },
  { label: "π", value: "π", variant: "fn" },
  { label: "AC", action: "clear", variant: "op" },
  { label: "ln", value: "ln(", variant: "fn" },
  { label: "log", value: "log(", variant: "fn" },
  { label: "√", value: "sqrt(", variant: "fn" },
  { label: "^", value: "^", variant: "op" },
  { label: "⌫", action: "back", variant: "op" },
  { label: "(", value: "(", variant: "op" },
  { label: ")", value: ")", variant: "op" },
  { label: "%", value: "%", variant: "op" },
  { label: "!", value: "!", variant: "op" },
  { label: "÷", value: "/", variant: "op" },
  { label: "7", value: "7" },
  { label: "8", value: "8" },
  { label: "9", value: "9" },
  { label: "e", value: "e", variant: "fn" },
  { label: "×", value: "*", variant: "op" },
  { label: "4", value: "4" },
  { label: "5", value: "5" },
  { label: "6", value: "6" },
  { label: "abs", value: "abs(", variant: "fn" },
  { label: "−", value: "-", variant: "op" },
  { label: "1", value: "1" },
  { label: "2", value: "2" },
  { label: "3", value: "3" },
  { label: "exp", value: "exp(", variant: "fn" },
  { label: "+", value: "+", variant: "op" },
  { label: "0", value: "0" },
  { label: ".", value: "." },
  { label: "00", value: "00" },
  { label: "=", action: "equals", variant: "eq" },
];

export function ScientificCalculator({ className }: { className?: string }) {
  const [expression, setExpression] = React.useState("");
  const [result, setResult] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [mode, setMode] = React.useState<AngleMode>("deg");
  const [history, setHistory] = React.useState<{ expression: string; result: string }[]>([]);

  const compute = React.useCallback(() => {
    try {
      const value = evaluateExpression(expression, mode);
      const formatted = formatResult(value);
      setResult(formatted);
      setError(null);
      setHistory((prev) => [{ expression, result: formatted }, ...prev].slice(0, 8));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid expression");
      setResult(null);
    }
  }, [expression, mode]);

  const press = (key: (typeof KEYS)[number]) => {
    setError(null);
    if (key.action === "clear") {
      setExpression("");
      setResult(null);
      return;
    }
    if (key.action === "back") {
      setExpression((e) => e.slice(0, -1));
      return;
    }
    if (key.action === "equals") {
      compute();
      return;
    }
    setExpression((e) => e + (key.value ?? ""));
  };

  return (
    <div className={cn("w-full", className)}>
      <div className="rounded-2xl border border-line bg-surface-2 p-4">
        <div className="mb-2 flex items-center justify-between">
          <Segmented
            ariaLabel="Angle mode"
            options={[
              { value: "deg", label: "DEG" },
              { value: "rad", label: "RAD" },
            ]}
            value={mode}
            onChange={(value) => setMode(value as AngleMode)}
          />
          {history.length > 0 ? (
            <button
              type="button"
              onClick={() => setHistory([])}
              className="inline-flex items-center gap-1 text-xs text-fg-subtle hover:text-fg"
            >
              <Delete className="h-3.5 w-3.5" /> Clear history
            </button>
          ) : null}
        </div>

        <input
          value={expression}
          onChange={(e) => setExpression(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              compute();
            }
          }}
          placeholder="Type or tap an expression"
          aria-label="Calculator expression"
          className="w-full bg-transparent text-right font-mono text-xl text-fg outline-none placeholder:text-fg-subtle"
        />
        <p
          className={cn(
            "mt-1 min-h-6 text-right font-mono text-2xl font-semibold tabular-nums",
            error ? "text-danger text-base font-normal" : "text-brand",
          )}
        >
          {error ?? result ?? ""}
        </p>
      </div>

      <div className="mt-3 grid grid-cols-5 gap-1.5">
        {KEYS.map((key) => (
          <button
            key={key.label}
            type="button"
            onClick={() => press(key)}
            className={cn(
              "min-h-11 rounded-xl border text-sm font-medium transition-colors active:scale-95",
              key.variant === "eq"
                ? "border-brand bg-brand text-white hover:brightness-110"
                : key.variant === "op"
                  ? "border-line bg-surface-3 text-fg hover:bg-line/60"
                  : key.variant === "fn"
                    ? "border-line bg-surface text-fg-muted hover:text-fg"
                    : "border-line bg-surface text-fg hover:bg-surface-2",
            )}
          >
            {key.label}
          </button>
        ))}
      </div>

      {history.length > 0 ? (
        <div className="mt-4">
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-fg-subtle">History</p>
          <ul className="space-y-1">
            {history.map((item, index) => (
              <li key={index}>
                <button
                  type="button"
                  onClick={() => setExpression(item.expression)}
                  className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-left font-mono text-xs hover:bg-surface-2"
                >
                  <span className="truncate text-fg-subtle">{item.expression}</span>
                  <span className="font-semibold text-fg">{item.result}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

export function CalculatorPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="Scientific calculator" size="sm">
      <ScientificCalculator />
    </Modal>
  );
}
