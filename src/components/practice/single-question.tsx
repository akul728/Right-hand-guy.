"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import { Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import {
  FeedbackPanel,
  QuestionBody,
  QuestionMeta,
  QuestionToolbar,
  type QuestionFeedback,
  type QuestionViewModel,
} from "./question-view";
import { attemptQuestion, reportQuestion, setMistakeReason, toggleBookmark } from "@/lib/actions/practice";
import { cn } from "@/lib/utils/cn";
import { formatClock } from "@/lib/utils/format";

export type PastAttempt = { id: string; isCorrect: boolean; selectedAnswer: string | null; attemptedAt: string };

export function SingleQuestion({
  question,
  bookmarked: initialBookmarked,
  pastAttempts,
  nextHref,
}: {
  question: QuestionViewModel;
  bookmarked: boolean;
  pastAttempts: PastAttempt[];
  nextHref?: string | null;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [answer, setAnswer] = React.useState("");
  const [feedback, setFeedback] = React.useState<QuestionFeedback | null>(null);
  const [attemptId, setAttemptId] = React.useState<string | null>(null);
  const [mistakeType, setMistakeType] = React.useState<string | null>(null);
  const [bookmarked, setBookmarked] = React.useState(initialBookmarked);
  const [pending, setPending] = React.useState(false);
  const [reportOpen, setReportOpen] = React.useState(false);
  const [reportReason, setReportReason] = React.useState("");
  const [reportDetails, setReportDetails] = React.useState("");
  const [elapsed, setElapsed] = React.useState(0);
  const started = React.useRef(Date.now());

  React.useEffect(() => {
    const id = window.setInterval(() => setElapsed(Math.round((Date.now() - started.current) / 1000)), 1000);
    return () => window.clearInterval(id);
  }, []);

  const submit = async () => {
    if (!answer) {
      toast({ title: "Choose an answer first", tone: "warning" });
      return;
    }
    setPending(true);
    const result = await attemptQuestion({
      questionId: question.id,
      answer,
      timeTakenSeconds: Math.round((Date.now() - started.current) / 1000),
    });
    setPending(false);
    if (!result.ok) {
      toast({ title: result.error, tone: "error" });
      return;
    }
    setFeedback({
      isCorrect: result.data.isCorrect!,
      correctAnswer: result.data.correctAnswer ?? "",
      solution: result.data.solution,
      concepts: result.data.concepts,
      timeTakenSeconds: Math.round((Date.now() - started.current) / 1000),
    });
    setAttemptId(result.data.attemptId ?? null);
    router.refresh();
  };

  const retry = () => {
    setAnswer("");
    setFeedback(null);
    setAttemptId(null);
    setMistakeType(null);
    started.current = Date.now();
    setElapsed(0);
  };

  const onBookmark = async () => {
    const next = !bookmarked;
    setBookmarked(next);
    const result = await toggleBookmark("question", question.id);
    if (!result.ok) {
      setBookmarked(!next);
      toast({ title: result.error, tone: "error" });
    }
  };

  const onMistakeSelect = async (type: string) => {
    setMistakeType(type);
    const result = await setMistakeReason(question.id, type, attemptId ?? undefined);
    if (!result.ok) toast({ title: result.error, tone: "error" });
  };

  const submitReport = async () => {
    const result = await reportQuestion(question.id, reportReason, reportDetails);
    if (result.ok) {
      toast({ title: "Reported", description: "Thanks — an admin will review this question." });
      setReportOpen(false);
      setReportReason("");
      setReportDetails("");
    } else {
      toast({ title: result.error, tone: "error" });
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_280px]">
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <QuestionMeta question={question} />
          <QuestionToolbar
            bookmarked={bookmarked}
            onBookmark={() => void onBookmark()}
            onReport={() => setReportOpen(true)}
          />
        </div>

        <div className="mt-5">
          <QuestionBody
            question={question}
            value={answer}
            onChange={setAnswer}
            disabled={Boolean(feedback)}
            feedback={feedback}
          />
        </div>

        {feedback ? (
          <FeedbackPanel
            feedback={feedback}
            question={question}
            onSelectMistake={(type) => void onMistakeSelect(type)}
            selectedMistake={mistakeType}
          />
        ) : null}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <span className="font-mono text-sm tabular-nums text-fg-subtle">{formatClock(elapsed)}</span>
          <div className="flex items-center gap-2">
            {feedback ? (
              <>
                <Button variant="outline" onClick={retry}>
                  <RotateCcw className="h-4 w-4" /> Try again
                </Button>
                {nextHref ? (
                  <Link href={nextHref}>
                    <Button>
                      Next question <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                ) : null}
              </>
            ) : (
              <Button onClick={() => void submit()} loading={pending}>
                Check answer
              </Button>
            )}
          </div>
        </div>
      </Card>

      <div className="space-y-4">
        <Card className="p-5">
          <p className="text-sm font-semibold">Your history with this question</p>
          {pastAttempts.length === 0 ? (
            <p className="mt-2 text-sm text-fg-muted">You have not attempted this one before.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {pastAttempts.map((attempt) => (
                <li key={attempt.id} className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-fg-muted">{new Date(attempt.attemptedAt).toLocaleDateString()}</span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 font-medium",
                      attempt.isCorrect
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
                        : "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300",
                    )}
                  >
                    {attempt.isCorrect ? "Correct" : "Wrong"} · {attempt.selectedAnswer ?? "—"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5">
          <p className="text-sm font-semibold">Practise more like this</p>
          <div className="mt-3 space-y-2">
            <Link
              href={`/practice/new?subject=${question.subjectCode}&count=10`}
              className="block rounded-lg border border-line p-2.5 text-xs font-medium transition-colors hover:border-line-strong hover:bg-surface-2"
            >
              10 more {question.subjectName} questions
            </Link>
            <Link
              href={`/practice/new?difficulty=${question.difficulty}&subject=${question.subjectCode}&count=10`}
              className="block rounded-lg border border-line p-2.5 text-xs font-medium transition-colors hover:border-line-strong hover:bg-surface-2"
            >
              10 more {question.difficulty} questions
            </Link>
          </div>
        </Card>
      </div>

      <Modal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        title="Report an issue"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setReportOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void submitReport()} disabled={!reportReason}>
              Send report
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {["Wrong answer", "Unclear wording", "Missing diagram", "Wrong chapter", "Duplicate", "Other"].map((reason) => (
              <button
                key={reason}
                type="button"
                onClick={() => setReportReason(reason)}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                  reportReason === reason ? "border-brand bg-brand text-white" : "border-line text-fg-muted hover:text-fg",
                )}
              >
                {reason}
              </button>
            ))}
          </div>
          <Textarea
            value={reportDetails}
            onChange={(e) => setReportDetails(e.target.value)}
            rows={3}
            placeholder="Optional details…"
          />
        </div>
      </Modal>
    </div>
  );
}
