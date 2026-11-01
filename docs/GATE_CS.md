# GATE CS workflows

## Demo bank

Run `npm run db:migrate` followed by `npm run db:seed-gate` against your development database. The GATE-only seed adds taxonomy if needed, 75 clearly labelled original DEMO questions (25 each of MCQ, MSQ and NAT), and three DEMO tests. It creates no accounts and fabricates no learner performance. Combined with the original foundation seed, the bank contains 93 questions and five tests.

- **Scoring & review lab:** nine questions, eight minutes. Includes one- and two-mark MCQs, exact/partial MSQ cases, zero, a negative integer and decimal NAT.
- **CS 65-question mock:** 65 questions, 100 marks, 180 minutes, covering every seeded CS topic. Subject weights and difficulty are illustrative; it is not an official GATE paper or calibrated forecast.
- **One-minute timer check:** three questions to exercise expiration quickly.

Rerunning the seed preserves existing question content and learner records. It refreshes only these three demo test definitions; already-started and completed attempts retain their frozen snapshots.

## Practice and saved work

`/gate/pyq` filters by subject, topic, type, difficulty, source, year and learner history. Pagination preserves filters. DEMO questions have no invented exam year. No official PYQs are included; authorized questions can be imported through the existing administrator workflow with source metadata. Question-specific links from bookmarks, mistakes and results reopen the exact question.

Selections survive previous/next navigation within a practice session. An answer is scored only on explicit submission; an unanswered response is rejected. Submission IDs prevent retrying the same HTTP request from counting twice. Submitted attempts, mastery, mistakes, notes, bookmarks and revision dates persist in PostgreSQL; an unfinished practice session's selections are held in the browser until navigation/reload.

Incorrect responses add or reopen a mistake. Learners can add a reflection and explicitly mark it understood. A later correct response improves mastery, but does not silently erase the learner's mistake-book reflection. Bookmark saves preserve existing notes unless a new note is supplied.

## Scoring and tests

Scoring runs on the server. The demo bank follows the [official GATE 2026 marking pattern](https://gate2026.iitg.ac.in/question-paper-pattern.html): a wrong MCQ loses one third of its marks, MSQ requires the exact answer set without partial credit, and MSQ/NAT have no negative marking. NAT uses an inclusive interval represented by the stored numerical answer ± tolerance. The [official answer-key guidance](https://gate2026.iitg.ac.in/QPs-answer-keys.html) explains accepted NAT ranges. Imported questions retain their explicitly configured scoring rules; review these before publication.

Starting a test freezes its text, answer keys, explanations and marking scheme. Active browser payloads omit keys and explanations. A unique active-attempt index prevents duplicate running attempts for the same learner/test. Answers, time spent, visited questions and review flags are persisted. Versioned saves reject a stale tab instead of overwriting newer work.

The palette distinguishes not visited, visited/unanswered, answered, marked/unanswered and marked/answered. A separate outline identifies the current question. Marked answers are scored normally. Clear response, previous/next, direct navigation and removal of review flags are available.

The clock is anchored to server time and uses a monotonic browser clock between synchronizations. Answer changes are saved after 500 ms, navigation saves before moving, and a ten-second heartbeat checkpoints time. Failed saves are visible with a retry control; unsaved changes trigger the browser's unload warning. Submission flushes the current answer before grading and is repeat-safe. The database rejects writes after the deadline. An open browser automatically submits at expiry; an expired attempt in a closed browser is finalized when reopened/submitted. Network failure cannot guarantee delivery of a response not yet acknowledged by the server.

## Results, mastery and adaptation

Results preserve historical snapshots and show gross marks, MCQ deductions, net score, correct/incorrect/unanswered totals, accuracy, elapsed time, and subject/topic/type/difficulty breakdowns. Every question includes the learner's response, correct answer/range, explanation, awarded marks and recorded time. Retry and bookmark actions connect results back to practice.

Analytics compare the latest seven days with the preceding seven days for accuracy and answering speed. Missing history is shown explicitly. Topic evidence, all-time accuracy, mastery and next revision are visible. Comparisons are descriptive: question mix and difficulty can differ.

Mastery uses the latest response to each of up to 20 distinct questions in a topic. It combines accuracy, evidence scaled by accuracy, and answering speed scaled by accuracy. Thus all-wrong answers yield zero mastery, and repetitions of one question do not inflate distinct-question evidence. A correct retry can improve the estimate. Incorrect responses reset revision to one day; a successful due review advances through 1, 3, 7, 14 and 30 days. Repeated same-day successes do not keep postponing the next review.

Adaptive sessions target 40% weak-topic questions, 25% unresolved mistakes, 20% due revision, and 15% unseen questions. Buckets are selected in that order with deduplication; small-session rounding, overlapping buckets and unavailable candidates are filled from the remaining ranked pool. Recent correct answers are deprioritized and repeated topics are penalized to improve variety. Each selected question shows its selection reason. This is an explicit heuristic, not a validated ability model or an official score/rank prediction.

## Verification

The GATE delivery passed **30 domain/component/database tests**, **all six GATE browser journeys**, TypeScript, ESLint and the optimized production build. Desktop test/results and the phone-width 65-question palette were also captured for visual QA. Tests used an isolated PGlite database; native PostgreSQL load/concurrency testing remains an operational deployment check.

The broader browser suite passed ten of eleven checks initially. After making the existing learner regression wait for the streamed dashboard redirect to finish loading before signing out, its targeted rerun passed as well. All eleven browser checks therefore passed across the suite run and targeted rerun.

Browser QA used `npx next dev --webpack --hostname 127.0.0.1` because the local Turbopack development session entered repeated refreshes. The production Turbopack build passed. No local preview was opened as part of this delivery.

`npm test` includes domain, component and database integration tests. The expanded GATE suite checks all 75 seed records, full-mock scoring, all question types, exact NAT boundaries, ownership, answer-key exclusion, version conflicts, deadlines, idempotency, evidence/revision behavior, filters, pagination, adaptive quotas and trend calculations.

`npx playwright test tests/e2e/gate.spec.ts` exercises the actual learner interfaces for practice, bookmarks/notes, mistakes, adaptive recommendations, palette/flags/clear, resume, signed/zero/decimal answers, results, automatic deadline submission, failed-save retry, stale-tab recovery and phone-width navigation. These tests use synthetic accounts and clean them up afterward. Use only a seeded development/test database.
