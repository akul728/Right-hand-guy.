/**
 * Spaced repetition. A pragmatic SM-2 variant used by flashcards, the revision
 * queue and mistake re-review scheduling.
 */

export type ReviewGrade = "again" | "hard" | "okay" | "easy";

export type SrsState = {
  ease: number;
  intervalDays: number;
  repetitions: number;
};

export type SrsResult = SrsState & { dueAt: Date };

const GRADE_QUALITY: Record<ReviewGrade, number> = {
  again: 1,
  hard: 3,
  okay: 4,
  easy: 5,
};

export function reviewSrs(state: SrsState, grade: ReviewGrade): SrsResult {
  const quality = GRADE_QUALITY[grade];
  let { ease, intervalDays, repetitions } = state;

  ease = Math.max(1.3, ease + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)));

  if (quality < 3) {
    repetitions = 0;
    intervalDays = grade === "again" ? 0.02 : 1; // ~30 minutes for a lapse
  } else {
    repetitions += 1;
    if (repetitions === 1) intervalDays = 1;
    else if (repetitions === 2) intervalDays = 3;
    else intervalDays = Math.min(180, Math.round(intervalDays * ease * 10) / 10);
    if (grade === "hard") intervalDays = Math.max(1, Math.round(intervalDays * 0.6 * 10) / 10);
    if (grade === "easy") intervalDays = Math.min(240, Math.round(intervalDays * 1.3 * 10) / 10);
  }

  return {
    ease: Math.round(ease * 100) / 100,
    intervalDays,
    repetitions,
    dueAt: new Date(Date.now() + intervalDays * 86_400_000),
  };
}

/** Mistakes come back sooner the more often they are repeated. */
export function scheduleMistakeReview(timesIncorrect: number): Date {
  const days = timesIncorrect >= 4 ? 1 : timesIncorrect === 3 ? 2 : timesIncorrect === 2 ? 3 : 4;
  return new Date(Date.now() + days * 86_400_000);
}

export function describeInterval(days: number): string {
  if (days < 1) return "later today";
  if (days === 1) return "tomorrow";
  if (days < 7) return `in ${Math.round(days)} days`;
  if (days < 30) return `in ${Math.round(days / 7)} weeks`;
  return `in ${Math.round(days / 30)} months`;
}
