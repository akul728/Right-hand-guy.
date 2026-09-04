"use client";

import * as React from "react";
import { Calculator, Plus, RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/input";
import { cn } from "@/lib/utils/cn";

type Row = { id: string; name: string; obtained: number; total: number; weight: number };

const STORAGE_KEY = "studyos.grade-calculator";

function uid() {
  return Math.random().toString(36).slice(2, 9);
}

export function GradeCalculator() {
  const [rows, setRows] = React.useState<Row[]>([
    { id: uid(), name: "Physics", obtained: 60, total: 100, weight: 1 },
    { id: uid(), name: "Chemistry", obtained: 70, total: 100, weight: 1 },
    { id: uid(), name: "Mathematics", obtained: 55, total: 100, weight: 1 },
  ]);
  const [targetPercent, setTargetPercent] = React.useState(75);
  const [hydrated, setHydrated] = React.useState(false);

  React.useEffect(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as { rows: Row[]; targetPercent: number };
        if (Array.isArray(parsed.rows) && parsed.rows.length > 0) setRows(parsed.rows);
        if (typeof parsed.targetPercent === "number") setTargetPercent(parsed.targetPercent);
      }
    } catch {
      // ignore corrupt storage
    }
    setHydrated(true);
  }, []);

  React.useEffect(() => {
    if (!hydrated) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ rows, targetPercent }));
  }, [rows, targetPercent, hydrated]);

  const update = (id: string, patch: Partial<Row>) =>
    setRows((prev) => prev.map((row) => (row.id === id ? { ...row, ...patch } : row)));

  const weightedObtained = rows.reduce((sum, row) => sum + row.obtained * row.weight, 0);
  const weightedTotal = rows.reduce((sum, row) => sum + row.total * row.weight, 0);
  const percent = weightedTotal > 0 ? (weightedObtained / weightedTotal) * 100 : 0;
  const marksNeeded = Math.max(0, (targetPercent / 100) * weightedTotal - weightedObtained);

  const grade =
    percent >= 90 ? "A+" : percent >= 80 ? "A" : percent >= 70 ? "B" : percent >= 60 ? "C" : percent >= 50 ? "D" : "E";

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
      <Card className="p-5">
        <div className="mb-3 flex items-center justify-between">
          <p className="text-sm font-semibold">Subjects and tests</p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setRows((prev) => [...prev, { id: uid(), name: "", obtained: 0, total: 100, weight: 1 }])}
          >
            <Plus className="h-4 w-4" /> Add row
          </Button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead className="text-left text-xs uppercase tracking-wide text-fg-subtle">
              <tr>
                <th className="pb-2 font-semibold">Name</th>
                <th className="pb-2 text-right font-semibold">Scored</th>
                <th className="pb-2 text-right font-semibold">Out of</th>
                <th className="pb-2 text-right font-semibold">Weight</th>
                <th className="pb-2 text-right font-semibold">%</th>
                <th className="pb-2" />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const rowPercent = row.total > 0 ? (row.obtained / row.total) * 100 : 0;
                return (
                  <tr key={row.id} className="border-t border-line">
                    <td className="py-2 pr-2">
                      <Input
                        value={row.name}
                        onChange={(e) => update(row.id, { name: e.target.value })}
                        placeholder="Test name"
                      />
                    </td>
                    <td className="py-2 pr-2">
                      <Input
                        type="number"
                        className="text-right"
                        value={row.obtained}
                        onChange={(e) => update(row.id, { obtained: Number(e.target.value) || 0 })}
                      />
                    </td>
                    <td className="py-2 pr-2">
                      <Input
                        type="number"
                        className="text-right"
                        value={row.total}
                        onChange={(e) => update(row.id, { total: Math.max(1, Number(e.target.value) || 1) })}
                      />
                    </td>
                    <td className="py-2 pr-2">
                      <Select value={String(row.weight)} onChange={(e) => update(row.id, { weight: Number(e.target.value) })}>
                        {[0.5, 1, 1.5, 2, 3].map((value) => (
                          <option key={value} value={value}>
                            ×{value}
                          </option>
                        ))}
                      </Select>
                    </td>
                    <td
                      className={cn(
                        "py-2 pr-2 text-right font-medium tabular-nums",
                        rowPercent >= 75 ? "text-success" : rowPercent >= 50 ? "text-warning" : "text-danger",
                      )}
                    >
                      {Math.round(rowPercent)}%
                    </td>
                    <td className="py-2 text-right">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Remove row"
                        disabled={rows.length === 1}
                        onClick={() => setRows((prev) => prev.filter((item) => item.id !== row.id))}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <Button
          variant="ghost"
          size="sm"
          className="mt-3"
          onClick={() => setRows([{ id: uid(), name: "", obtained: 0, total: 100, weight: 1 }])}
        >
          <RotateCcw className="h-4 w-4" /> Clear all
        </Button>
      </Card>

      <div className="space-y-4">
        <Card className="p-5 text-center">
          <Calculator className="mx-auto h-5 w-5 text-brand" aria-hidden />
          <p className="mt-2 text-4xl font-semibold tabular-nums">{percent.toFixed(1)}%</p>
          <p className="text-xs text-fg-muted">
            {Math.round(weightedObtained)} of {Math.round(weightedTotal)} weighted marks
          </p>
          <Badge tone={percent >= 75 ? "success" : percent >= 50 ? "warning" : "danger"} className="mt-3">
            Grade {grade}
          </Badge>
        </Card>

        <Card className="p-5">
          <p className="text-sm font-semibold">What do I need?</p>
          <label className="mt-3 block">
            <span className="mb-1 block text-xs font-medium text-fg-muted">Target percentage</span>
            <Input
              type="number"
              min={1}
              max={100}
              value={targetPercent}
              onChange={(e) => setTargetPercent(Math.max(1, Math.min(100, Number(e.target.value) || 1)))}
            />
          </label>
          <p className="mt-3 text-sm text-fg-muted">
            {marksNeeded === 0 ? (
              <>You are already above {targetPercent}%. Keep it there.</>
            ) : (
              <>
                You need <span className="font-semibold text-fg">{Math.ceil(marksNeeded)}</span> more weighted marks to
                reach {targetPercent}%.
              </>
            )}
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs leading-relaxed text-fg-muted">
            Saved in this browser only — it is a scratch pad for school and coaching test scores, separate from the
            practice analytics that come from your own attempts in the app.
          </p>
        </Card>
      </div>
    </div>
  );
}
