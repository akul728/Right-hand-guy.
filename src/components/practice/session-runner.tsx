"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Flag, Grid3x3, LayoutGrid, Loader2, SkipForward } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Modal, ConfirmDialog } from "@/components/ui/modal";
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
import {
  finishSession,
  reportQuestion,
  setMistakeReason,
  submitAnswer,
  toggleBookmark,
} from "@/lib/actions/practice";
import { cn } from "@/lib/utils/cn";
import { formatClock } from "@/lib/utils/format";

export type SessionQuestion = QuestionViewModel & {
  position: number;
  savedAnswer: string | null;
  markedForReview: boolean;
  bookmarked: boolean;
};

export type SessionInfo = {
  id: string;
  mode: string;
  title: string;
  timeLimitSeconds: number | null;
  startedAt: string;
};

type Status = "unanswered" | "answered" | "marked" | "answered-marked";

export function SessionRunner({
  session,
  questions: initialQuestions,
}: {
  session: SessionInfo;
  questions: SessionQuestion[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const deferred = session.mode === "test" || session.mode === "mock";

  const [index, setIndex] = React.useState(() => {
    const firstUnanswered = initialQuestions.findIndex((q) => !q.savedAnswer);
    return firstUnanswered === -1 ? 0 : firstUnanswered;
  });
  const [answers, setAnswers] = React.useState<Record<string, string>>(() =>
    Object.fromEntries(initialQuestions.filter((q) => q.savedAnswer).map((q) => [q.id, q.savedAnswer!])),
  );
  const [marked, setMarked] = React.useState<Record<string, boolean>>(() =>
    Object.fromEntries(initialQuestions.map((q) => [q.id, q.markedForReview])),
  );
  const [bookmarks, setBookmarks] = React.useState<Record<string, boolean>>(() =>
    Object.fromEntries(initialQuestions.map((q) => [q.id, q.bookmarked])),
  );
  const [feedback, setFeedback] = React.useState<Record<string, QuestionFeedback>>({});
  const [attemptIds, setAttemptIds] = React.useState<Record<string, string>>({});
  const [mistakeTypes, setMistakeTypes] = React.useState<Record<string, string>>({});
  const [submitting, setSubmitting] = React.useState(false);
  const [finishing, setFinishing] = React.useState(false);
  const [navigatorOpen, setNavigatorOpen] = React.useState(false);
  const [confirmSubmit, setConfirmSubmit] = React.useState(false);
  const [reportOpen, setReportOpen] = React.useState(false);
  const [reportReason, setReportReason] = React.useState("");
  const [reportDetails, setReportDetails] = React.useState("");
  const [savingMistake, setSavingMistake] = React.useState(false);

  const questions = initialQuestions;
  const current = questions[index];

  // Section tabs: papers that span multiple subjects behave like a real exam.
  const sections = React.useMemo(() => {
    const map = new Map<string, { name: string; firstIndex: number; count: number }>();
    questions.forEach((question, i) => {
      const entry = map.get(question.subjectCode);
      if (entry) entry.count += 1;
      else map.set(question.subjectCode, { name: question.subjectName, firstIndex: i, count: 1 });
    });
    return [...map.entries()].map(([code, value]) => ({ code, ...value }));
  }, [questions]);
  const questionStart = React.useRef<number>(Date.now());
  const [elapsed, setElapsed] = React.useState(0);
  const [remaining, setRemaining] = React.useState<number | null>(null);

  React.useEffect(() => {
    questionStart.current = Date.now();
    setElapsed(0);
  }, [index]);

  // Per-question stopwatch + overall countdown (survives refresh via startedAt).
  React.useEffect(() => {
    const id = window.setInterval(() => {
      setElapsed(Math.round((Date.now() - questionStart.current) / 1000));
      if (session.timeLimitSeconds) {
        const spent = (Date.now() - new Date(session.startedAt).getTime()) / 1000;
        setRemaining(Math.max(0, Math.round(session.timeLimitSeconds - spent)));
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [session.timeLimitSeconds, session.startedAt]);

  const doFinish = React.useCallback(async () => {
    setFinishing(true);
    const result = await finishSession(session.id);
    if (!result.ok) {
      setFinishing(false);
      toast({ title: result.error, tone: "error" });
      return;
    }
    router.push(`/practice/session/${session.id}/results`);
    router.refresh();
  }, [router, session.id, toast]);

  React.useEffect(() => {
    if (remaining === 0 && !finishing) {
      toast({ title: "Time's up", description: "Your session has been submitted automatically.", tone: "warning" });
      void doFinish();
    }
  }, [remaining, finishing, doFinish, toast]);

  const statusOf = (question: SessionQuestion): Status => {
    const answered = Boolean(answers[question.id]);
    const isMarked = marked[question.id];
    if (answered && isMarked) return "answered-marked";
    if (answered) return "answered";
    if (isMarked) return "marked";
    return "unanswered";
  };

  const saveCurrent = async (options: { skip?: boolean } = {}) => {
    if (!current) return null;
    const answer = options.skip ? null : (answers[current.id] ?? null);
    setSubmitting(true);
    const result = await submitAnswer({
      sessionId: session.id,
      questionId: current.id,
      answer,
      timeTakenSeconds: Math.round((Date.now() - questionStart.current) / 1000),
      markedForReview: marked[current.id] ?? false,
      immediateFeedback: !deferred,
    });
    setSubmitting(false);
    if (!result.ok) {
      toast({ title: result.error, tone: "error" });
      return null;
    }
    return result.data;
  };

  const onSubmitAnswer = async () => {
    if (!current || !answers[current.id]) {
      toast({ title: "Pick an answer first", tone: "warning" });
      return;
    }
    const data = await saveCurrent();
    if (!data || data.isCorrect === null) return;
    setFeedback((prev) => ({
      ...prev,
      [current.id]: {
        isCorrect: data.isCorrect!,
        correctAnswer: data.correctAnswer ?? "",
        solution: data.solution,
        concepts: data.concepts,
        timeTakenSeconds: Math.round((Date.now() - questionStart.current) / 1000),
      },
    }));
    if (data.attemptId) setAttemptIds((prev) => ({ ...prev, [current.id]: data.attemptId! }));
  };

  const goTo = async (nextIndex: number, options: { save?: boolean } = { save: true }) => {
    if (options.save && deferred) await saveCurrent();
    setIndex(Math.max(0, Math.min(questions.length - 1, nextIndex)));
    setNavigatorOpen(false);
  };

  const onNext = async () => {
    if (index === questions.length - 1) {
      setConfirmSubmit(true);
      return;
    }
    await goTo(index + 1);
  };

  const onSkip = async () => {
    await saveCurrent({ skip: true });
    await goTo(index + 1, { save: false });
  };

  const onToggleMark = async () => {
    setMarked((prev) => ({ ...prev, [current.id]: !prev[current.id] }));
    if (deferred) {
      await submitAnswer({
        sessionId: session.id,
        questionId: current.id,
        answer: answers[current.id] ?? null,
        timeTakenSeconds: Math.round((Date.now() - questionStart.current) / 1000),
        markedForReview: !marked[current.id],
        immediateFeedback: false,
      });
    }
  };

  const onBookmark = async () => {
    const next = !bookmarks[current.id];
    setBookmarks((prev) => ({ ...prev, [current.id]: next }));
    const result = await toggleBookmark("question", current.id);
    if (!result.ok) {
      setBookmarks((prev) => ({ ...prev, [current.id]: !next }));
      toast({ title: result.error, tone: "error" });
    }
  };

  const onMistakeSelect = async (type: string) => {
    setSavingMistake(true);
    setMistakeTypes((prev) => ({ ...prev, [current.id]: type }));
    const result = await setMistakeReason(current.id, type, attemptIds[current.id]);
    setSavingMistake(false);
    if (!result.ok) toast({ title: result.error, tone: "error" });
  };

  const submitReport = async () => {
    const result = await reportQuestion(current.id, reportReason, reportDetails);
    if (result.ok) {
      toast({ title: "Reported", description: "Thanks — an admin will review this question." });
      setReportOpen(false);
      setReportReason("");
      setReportDetails("");
    } else {
      toast({ title: result.error, tone: "error" });
    }
  };

  const answeredCount = Object.values(answers).filter(Boolean).length;
  const currentFeedback = feedback[current?.id ?? ""] ?? null;
  const locked = Boolean(currentFeedback);

  if (!current) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm text-fg-muted">This session has no questions.</p>
      </Card>
    );
  }

  return (
    <div className="pb-28 md:pb-0">
      {/* Header */}
      <div className="sticky top-16 z-20 -mx-4 mb-4 border-b border-line bg-bg/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wide text-fg-subtle">{session.title}</p>
            <p className="text-sm font-semibold">
              Question {index + 1} / {questions.length}
              <span className="ml-2 font-normal text-fg-muted">{answeredCount} answered</span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            {remaining !== null ? (
              <span
                className={cn(
                  "rounded-lg px-2.5 py-1.5 font-mono text-sm font-semibold tabular-nums",
                  remaining < 60 ? "bg-red-50 text-danger dark:bg-red-500/10" : "bg-surface-3 text-fg",
                )}
                aria-live="polite"
              >
                {formatClock(remaining)}
              </span>
            ) : (
              <span className="rounded-lg bg-surface-3 px-2.5 py-1.5 font-mono text-sm tabular-nums text-fg-muted">
                {formatClock(elapsed)}
              </span>
            )}
            <Button variant="outline" size="sm" onClick={() => setNavigatorOpen(true)}>
              <LayoutGrid className="h-4 w-4" />
              <span className="hidden sm:inline">Navigator</span>
            </Button>
            <Button variant="soft" size="sm" onClick={() => setConfirmSubmit(true)}>
              Submit
            </Button>
          </div>
        </div>
        <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-surface-3">
          <div
            className="h-full rounded-full bg-brand transition-[width] duration-300"
            style={{ width: `${((index + 1) / questions.length) * 100}%` }}
          />
        </div>

        {sections.length > 1 ? (
          <div className="no-scrollbar mt-2.5 flex gap-1.5 overflow-x-auto" role="tablist" aria-label="Sections">
            {sections.map((section) => {
              const active = current?.subjectCode === section.code;
              return (
                <button
                  key={section.code}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => void goTo(section.firstIndex)}
                  className={cn(
                    "shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                    active
                      ? "border-brand bg-brand-soft text-brand dark:text-indigo-200"
                      : "border-line bg-surface text-fg-muted hover:text-fg",
                  )}
                >
                  {section.name}
                  <span className="ml-1.5 text-[11px] text-fg-subtle">{section.count}</span>
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_260px]">
        <Card className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <QuestionMeta question={current} />
            <QuestionToolbar
              bookmarked={bookmarks[current.id] ?? false}
              onBookmark={() => void onBookmark()}
              onReport={() => setReportOpen(true)}
              extra={
                <Button
                  variant={marked[current.id] ? "soft" : "ghost"}
                  size="sm"
                  onClick={() => void onToggleMark()}
                  aria-pressed={marked[current.id] ?? false}
                >
                  <Flag className={cn("h-4 w-4", marked[current.id] && "fill-current")} />
                  <span className="hidden sm:inline">Review</span>
                </Button>
              }
            />
          </div>

          <div className="mt-5">
            <QuestionBody
              question={current}
              value={answers[current.id] ?? ""}
              onChange={(value) => setAnswers((prev) => ({ ...prev, [current.id]: value }))}
              disabled={locked}
              feedback={currentFeedback}
            />
          </div>

          {currentFeedback ? (
            <FeedbackPanel
              feedback={currentFeedback}
              question={current}
              onSelectMistake={(type) => void onMistakeSelect(type)}
              selectedMistake={mistakeTypes[current.id] ?? null}
              savingMistake={savingMistake}
            />
          ) : null}

          {/* Desktop actions */}
          <div className="mt-6 hidden flex-wrap items-center justify-between gap-3 md:flex">
            <Button variant="ghost" onClick={() => void goTo(index - 1)} disabled={index === 0 || submitting}>
              <ArrowLeft className="h-4 w-4" /> Previous
            </Button>
            <div className="flex items-center gap-2">
              {!deferred && !currentFeedback ? (
                <>
                  <Button variant="outline" onClick={() => void onSkip()} disabled={submitting}>
                    <SkipForward className="h-4 w-4" /> Skip
                  </Button>
                  <Button onClick={() => void onSubmitAnswer()} loading={submitting}>
                    Check answer
                  </Button>
                </>
              ) : (
                <Button onClick={() => void onNext()} loading={submitting}>
                  {index === questions.length - 1 ? "Finish session" : "Next question"}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        </Card>

        {/* Navigator (desktop) */}
        <div className="hidden lg:block">
          <Card className="sticky top-40 p-4">
            <p className="mb-3 flex items-center gap-2 text-sm font-semibold">
              <Grid3x3 className="h-4 w-4" aria-hidden /> Question navigator
            </p>
            <NavigatorGrid
              questions={questions}
              index={index}
              statusOf={statusOf}
              onSelect={(i) => void goTo(i)}
            />
            <NavigatorLegend />
          </Card>
        </div>
      </div>

      {/* Mobile action bar */}
      <div className="safe-bottom fixed inset-x-0 bottom-[58px] z-30 border-t border-line bg-surface/95 p-3 backdrop-blur md:hidden">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => void goTo(index - 1)} disabled={index === 0} aria-label="Previous question">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          {!deferred && !currentFeedback ? (
            <>
              <Button variant="outline" className="flex-1" onClick={() => void onSkip()} disabled={submitting}>
                Skip
              </Button>
              <Button className="flex-[2]" onClick={() => void onSubmitAnswer()} loading={submitting}>
                Check answer
              </Button>
            </>
          ) : (
            <Button className="flex-1" onClick={() => void onNext()} loading={submitting}>
              {index === questions.length - 1 ? "Finish" : "Next"}
              <ArrowRight className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      {/* Navigator modal (mobile/tablet) */}
      <Modal open={navigatorOpen} onClose={() => setNavigatorOpen(false)} title="Question navigator" size="md">
        <NavigatorGrid questions={questions} index={index} statusOf={statusOf} onSelect={(i) => void goTo(i)} />
        <NavigatorLegend />
      </Modal>

      {/* Report dialog */}
      <Modal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        title="Report an issue"
        description="Flag anything wrong with this question and an admin will review it."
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
                  reportReason === reason
                    ? "border-brand bg-brand text-white"
                    : "border-line text-fg-muted hover:text-fg",
                )}
              >
                {reason}
              </button>
            ))}
          </div>
          <Textarea
            value={reportDetails}
            onChange={(e) => setReportDetails(e.target.value)}
            placeholder="Optional details…"
            rows={3}
          />
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmSubmit}
        onClose={() => setConfirmSubmit(false)}
        onConfirm={() => void doFinish()}
        loading={finishing}
        title="Submit this session?"
        confirmLabel="Submit & see results"
        message={
          <>
            You have answered <strong>{answeredCount}</strong> of {questions.length} questions.
            {answeredCount < questions.length ? " Unanswered questions will be marked as skipped." : ""}
          </>
        }
      />
    </div>
  );
}

function NavigatorGrid({
  questions,
  index,
  statusOf,
  onSelect,
}: {
  questions: SessionQuestion[];
  index: number;
  statusOf: (q: SessionQuestion) => Status;
  onSelect: (index: number) => void;
}) {
  return (
    <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-8 lg:grid-cols-5">
      {questions.map((question, i) => {
        const status = statusOf(question);
        return (
          <button
            key={question.id}
            type="button"
            onClick={() => onSelect(i)}
            aria-label={`Go to question ${i + 1}, ${status.replace("-", " and ")}`}
            aria-current={i === index ? "true" : undefined}
            className={cn(
              "flex h-10 items-center justify-center rounded-lg border text-sm font-semibold transition-all",
              i === index && "ring-2 ring-[var(--ring)] ring-offset-1 ring-offset-[var(--surface)]",
              status === "answered" && "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-300",
              status === "answered-marked" && "border-violet-300 bg-violet-50 text-violet-700 dark:border-violet-500/40 dark:bg-violet-500/10 dark:text-violet-300",
              status === "marked" && "border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-300",
              status === "unanswered" && "border-line bg-surface text-fg-muted hover:border-line-strong",
            )}
          >
            {i + 1}
          </button>
        );
      })}
    </div>
  );
}

function NavigatorLegend() {
  const items = [
    { label: "Answered", className: "bg-emerald-500" },
    { label: "Marked", className: "bg-amber-500" },
    { label: "Answered + marked", className: "bg-violet-500" },
    { label: "Not visited", className: "bg-slate-300 dark:bg-slate-600" },
  ];
  return (
    <ul className="mt-4 space-y-1.5">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-2 text-xs text-fg-muted">
          <span className={cn("h-2.5 w-2.5 rounded-full", item.className)} />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

export function SessionResumeBanner({ sessionId }: { sessionId: string }) {
  return (
    <Card className="mb-4 flex items-center justify-between gap-3 border-amber-200 bg-amber-50/60 p-4 dark:border-amber-500/30 dark:bg-amber-500/5">
      <div className="flex items-center gap-2.5">
        <Loader2 className="h-4 w-4 animate-spin text-amber-600" aria-hidden />
        <p className="text-sm text-amber-800 dark:text-amber-200">You have a session in progress.</p>
      </div>
      <Link href={`/practice/session/${sessionId}`}>
        <Button size="sm" variant="soft">
          Resume
        </Button>
      </Link>
    </Card>
  );
}
