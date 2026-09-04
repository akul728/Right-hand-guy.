"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, Download, FileUp, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { importQuestionFile, type ImportOutcome } from "@/lib/actions/admin";
import { cn } from "@/lib/utils/cn";

const CSV_TEMPLATE = `exam,year,subject,chapter,topic,question_type,difficulty,question_text,options,correct_answer,tolerance,solution,concepts,tags,source
jee-main,,physics,units-and-measurement,,mcq,easy,"The dimensional formula of impulse is:","[M L T^-1] | [M L^2 T^-1] | [M L T^-2] | [M L^2 T^-2]",A,,"Impulse = force x time = M L T^-2 x T = M L T^-1",dimensions|impulse,mechanics,My dataset
jee-main,,chemistry,mole-concept,,numerical,medium,"How many moles are there in 36 g of water? (Answer to 1 decimal place)",,2.0,0.05,"36 / 18 = 2 moles",mole|stoichiometry,,My dataset`;

const JSON_TEMPLATE = `[
  {
    "exam": "jee-main",
    "subject": "physics",
    "chapter": "units-and-measurement",
    "question_type": "mcq",
    "difficulty": "easy",
    "question_text": "The dimensional formula of impulse is:",
    "options": ["[M L T^-1]", "[M L^2 T^-1]", "[M L T^-2]", "[M L^2 T^-2]"],
    "correct_answer": "A",
    "solution": "Impulse = force x time = M L T^-2 x T = M L T^-1",
    "concepts": ["dimensions", "impulse"],
    "source": "My dataset"
  }
]`;

export function ImportPanel() {
  const router = useRouter();
  const { toast } = useToast();
  const [format, setFormat] = React.useState<"csv" | "json">("csv");
  const [content, setContent] = React.useState("");
  const [filename, setFilename] = React.useState("pasted-data");
  const [sourceType, setSourceType] = React.useState<"imported" | "demo" | "user">("imported");
  const [defaultSource, setDefaultSource] = React.useState("Imported dataset");
  const [createMissingTaxonomy, setCreateMissingTaxonomy] = React.useState(true);
  const [pending, setPending] = React.useState(false);
  const [outcome, setOutcome] = React.useState<ImportOutcome | null>(null);

  const onFile = async (file: File) => {
    const text = await file.text();
    setContent(text);
    setFilename(file.name);
    setFormat(file.name.toLowerCase().endsWith(".json") ? "json" : "csv");
    setOutcome(null);
  };

  const run = async (dryRun: boolean) => {
    setPending(true);
    setOutcome(null);
    const result = await importQuestionFile({
      filename,
      format,
      content,
      sourceType,
      defaultSource,
      createMissingTaxonomy,
      dryRun,
    });
    setPending(false);
    if (!result.ok) {
      toast({ title: result.error, tone: "error" });
      return;
    }
    setOutcome(result.data);
    toast({
      title: dryRun ? "Validation finished" : (result.message ?? "Import finished"),
      description: dryRun
        ? `${result.data.total - result.data.failed} of ${result.data.total} rows are valid.`
        : undefined,
      tone: result.data.failed > 0 ? "warning" : "success",
    });
    if (!dryRun) router.refresh();
  };

  const download = (text: string, name: string) => {
    const blob = new Blob([text], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = name;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold">Import questions</p>
          <p className="text-xs text-fg-muted">
            CSV or JSON. Duplicates are detected by content hash, so re-importing a file is safe.
          </p>
        </div>
        <div className="flex gap-1.5">
          <Button variant="ghost" size="sm" onClick={() => download(CSV_TEMPLATE, "questions-template.csv")}>
            <Download className="h-4 w-4" /> CSV template
          </Button>
          <Button variant="ghost" size="sm" onClick={() => download(JSON_TEMPLATE, "questions-template.json")}>
            <Download className="h-4 w-4" /> JSON template
          </Button>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Field label="Format">
          <Select value={format} onChange={(e) => setFormat(e.target.value as "csv" | "json")}>
            <option value="csv">CSV</option>
            <option value="json">JSON</option>
          </Select>
        </Field>
        <Field label="Source label" hint="Stored on every imported question">
          <Input value={defaultSource} onChange={(e) => setDefaultSource(e.target.value)} maxLength={120} />
        </Field>
        <Field
          label="Marked as"
          hint="Only label questions as PYQ-style by giving them a year in the file — never fake it."
        >
          <Select value={sourceType} onChange={(e) => setSourceType(e.target.value as typeof sourceType)}>
            <option value="imported">Imported dataset</option>
            <option value="user">My own questions</option>
            <option value="demo">Demo / sample content</option>
          </Select>
        </Field>
        <Field label="Upload a file">
          <label
            className={cn(
              "flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-line px-3 py-2.5 text-sm text-fg-muted transition-colors hover:border-line-strong hover:bg-surface-2",
            )}
          >
            <FileUp className="h-4 w-4" aria-hidden />
            <span className="truncate">{filename === "pasted-data" ? "Choose .csv or .json" : filename}</span>
            <input
              type="file"
              accept=".csv,.json,text/csv,application/json"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void onFile(file);
              }}
            />
          </label>
        </Field>
      </div>

      <Field label="Or paste the data" className="mt-3">
        <Textarea
          value={content}
          onChange={(e) => {
            setContent(e.target.value);
            setOutcome(null);
          }}
          rows={10}
          placeholder={format === "csv" ? CSV_TEMPLATE : JSON_TEMPLATE}
          className="font-mono text-xs"
        />
      </Field>

      <label className="mt-3 flex items-center gap-2 text-sm text-fg-muted">
        <input
          type="checkbox"
          checked={createMissingTaxonomy}
          onChange={(e) => setCreateMissingTaxonomy(e.target.checked)}
          className="h-4 w-4 rounded border-line accent-[var(--brand)]"
        />
        Create chapters and topics that do not exist yet
      </label>

      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => void run(true)} loading={pending} disabled={content.trim().length < 2}>
          Validate only
        </Button>
        <Button onClick={() => void run(false)} loading={pending} disabled={content.trim().length < 2}>
          <Upload className="h-4 w-4" /> Import questions
        </Button>
      </div>

      {outcome ? (
        <div className="mt-4 rounded-xl border border-line p-4">
          <div className="flex flex-wrap items-center gap-2">
            {outcome.failed === 0 ? (
              <CheckCircle2 className="h-4 w-4 text-success" aria-hidden />
            ) : (
              <AlertTriangle className="h-4 w-4 text-warning" aria-hidden />
            )}
            <p className="text-sm font-semibold">
              {outcome.dryRun ? "Validation result" : "Import result"}
            </p>
            {outcome.dryRun ? <Badge tone="neutral">Nothing was written</Badge> : null}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { label: "Rows", value: outcome.total, tone: "" },
              { label: "Imported", value: outcome.inserted, tone: "text-success" },
              { label: "Duplicates", value: outcome.duplicates, tone: "text-fg-muted" },
              { label: "Failed", value: outcome.failed, tone: outcome.failed > 0 ? "text-danger" : "" },
            ].map((item) => (
              <div key={item.label} className="rounded-lg bg-surface-2 p-2.5">
                <p className={cn("text-lg font-semibold tabular-nums", item.tone)}>{item.value}</p>
                <p className="text-xs text-fg-subtle">{item.label}</p>
              </div>
            ))}
          </div>

          {outcome.errors.length > 0 ? (
            <div className="mt-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-fg-subtle">
                First {Math.min(outcome.errors.length, 20)} problems
              </p>
              <ul className="scrollbar-thin mt-1.5 max-h-48 space-y-1 overflow-y-auto text-xs">
                {outcome.errors.slice(0, 20).map((error, index) => (
                  <li key={index} className="rounded-md bg-danger/5 px-2 py-1.5 text-fg-muted">
                    <span className="font-medium text-danger">Row {error.row}:</span> {error.message}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}

      <p className="mt-4 text-xs leading-relaxed text-fg-subtle">
        Only import datasets you have the right to use. Do not upload scraped coaching material or copyrighted question
        banks — and never label AI-generated or demo questions as official past papers.
      </p>
    </Card>
  );
}
