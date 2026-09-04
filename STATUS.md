# JEE Study OS — build status

Verified against a running server and a clean `next build` on 2026-09-04.

## Delivered phases

| Phase | Scope | State |
|---|---|---|
| 1 | Schema (35 tables), auth, app shell, onboarding, dashboard, PWA | Done |
| 2 | Practice engine: bank, filters, session runner, results, mistake book, bookmarks, quiz | Done |
| 3 | Mock tests: exam patterns, custom paper builder, sectional analysis | Done |
| 4 | Learn: concepts, notes, flashcards (SM-2), formula sheets, revision centre, mind maps | Done |
| 5 | Planner + tools: tasks, timetable, habits, countdowns, study plan, 6 tools | Done |
| 6 | Analytics: overview, subjects, chapters, mistake patterns, study time | Done |
| 7 | AI: provider-agnostic client, offline explainer fallback, study assistant | Done |
| 8 | Profile, badges, settings, data export, /more, admin + CSV/JSON import, icons | Done |
| 9 | Audit fixes: saved formulas, AI explain wiring, real feature tiers, loading states | Done |

## Phase 9 — gaps closed after auditing the codebase

Each of these was code that existed but was not reachable or not enforced:

- **Saved formulas** — the formula sheet wrote `bookmarks` rows with
  `itemType='formula'` that nothing ever read. `/practice/bookmarks` now has
  Questions / Formulas tabs, and un-starring works from either place.
- **`explainQuestion`** — a working server action with no caller. Wired into
  results review and the mistake book; labels itself "stored solution" when no
  AI provider is configured.
- **Feature tiers** — `canAccess` was dead code with every feature marked free.
  Tiers are now backed by an `ai_usage` table (migration `0001`) and enforced on
  AI requests, import size and mock length, with the allowance shown in
  Settings. Still no payments, and no study feature is locked.
- **Two conflicting `isAiConfigured` definitions** — config required
  `AI_API_KEY && AI_PROVIDER`, the client required only `AI_API_KEY`. Unified.
- **Loading states** — added an app-wide streaming skeleton.

## How correctness was verified

- `npm run build` — compiles clean, 54 routes, types pass.
- Two real accounts exercised over HTTP; every statistic differs per account
  (192 attempts / 69.8% vs 12 attempts / 50%), recommendations differ, badges
  differ (4/10 vs 1/10).
- User A opening User B's session results receives the not-found page.
- A student calling the admin import action receives `Admin access required.`
- Import pipeline: valid rows insert, invalid rows report per-row errors,
  re-import is detected as duplicates.
- Learn/Planner writes re-read from Postgres after each action; timetable
  overlaps and future habit ticks are rejected.
- AI quota counted to exactly 25/25 on the free plan, refused call 26, then
  reset — verified against the `ai_usage` table.
- Formula star → appears on the saved page → un-star → gone (round trip).
- `explainQuestion` returns the stored solution labelled
  "no AI model is configured" while AI is off.

## Dev-only QA harnesses

All return 404 unless `NODE_ENV=development`:

- `/api/dev/login`, `/api/dev/signup` — session helpers
- `/api/dev/practice-smoke` — full practice/timed/test/mock run
- `/api/dev/import-smoke` — CSV validate / import / dedupe / cleanup
- `/api/dev/workspace-smoke` — Learn + Planner write paths
- `/api/dev/whoami-stats` — per-user computed statistics
- `/api/dev/plan-smoke` — proves the AI quota counts, blocks at the limit and resets

## Not implemented by design

- Payments (feature tiers are structured, nothing is charged).
- Real past-paper content: the bank ships demo questions only, labelled as
  such. `year`-bearing PYQ datasets can be imported via the admin panel.
