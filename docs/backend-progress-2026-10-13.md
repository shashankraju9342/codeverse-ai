# CODEVERSE AI — Tuesday backend completion report

Planned checkpoint: October 13, 2026. Work executed on the workstation's October 12 date, ahead of the planned day. Target remains Wednesday, October 14. No production deployment, pushes, commits, database resets or deletion of real accounts.

## 1. Summary and baseline

**Local engineering checkpoint completed and verified. Overall public-beta operations remain partially complete.** The local application/database work is distinct from hosted email, backup scheduling/retention, external alerting and release acceptance. There are no unresolved failures in the executed final tests, static checks or builds. Development is left running at `http://localhost:3000` with its independent expiration worker; staging was stopped after validation to conserve workstation memory. Both PostgreSQL clusters remain available.

Reviewed the October 11/12 reports, existing authentication and live-email follow-up, schema/migrations, Next.js installed guides, GATE scoring/saves/finalization, learning, privacy, logs and tests. There is no Git commit history: the existing project remains untracked on its initial branch. Existing Next 16.4 / React 19 / Prisma 7.10 / Better Auth architecture is preserved. No new dependency or schema migration was needed.

Development and staging are separate native PostgreSQL 17.11 Docker clusters, on loopback ports 5440/5441, with persistent volumes and restricted runtime roles. Both migration-status checks found all three existing migrations applied. The isolated restore passed the original 43-test suite before Day 3 changes. Day 2's live verification/reset for the owner's Resend test inbox was previously confirmed; automated Day 3 tests force local email and never use the live key.

## 2. Concurrent examinations

- Owned attempt rows are locked for save/finalization. Version mismatches return explicit 409 conflicts. Overlapping saves cannot silently overwrite an accepted version.
- Deadline conditions are checked using PostgreSQL `clock_timestamp()` at the actual UPDATE, including lock wait time. Finalization also uses database time.
- Manual submission and expiration share one serializable finalization transaction. A terminal result is returned unchanged on retries.
- Per-learner locking serializes answer/mastery evidence. Existing unique answer-request, XP and achievement constraints remain in force. Results, question attempts, mastery, XP and result notification are committed together.
- Serializable retry handling now covers PostgreSQL 40001/40P01 surfaced by Prisma's pg adapter as P2010 as well as P2034; exhausted contention is an explicit retriable 409.

Five real database tests cover repeated overlapping saves, concurrent manual/expiration submissions, autosave/submission overlap, a save blocked behind a row lock until its fixture deadline expires, and replayed practice answers. Each checks persisted state; they are not sequential-only simulations. Browser HTTP tests additionally send parallel save/submission requests and inspect final XP/results. These bounded tests do not establish a production throughput limit.

## 3. Scoring and analytics

The existing scoring engine is retained. MCQ one/two-mark penalties, exact MSQ sets, NAT zero/decimal/tolerance boundaries, omissions and configurable penalties are covered. Demo rules align with the [official GATE 2026 paper pattern](https://gate2026.iitg.ac.in/question-paper-pattern.html); stored question configuration/snapshots remain authoritative for individual papers.

`gateAnalytics` uses a repeatable-read transaction for authenticated learner data. Completed frozen results drive exam/subject/topic totals; active attempts do not contribute final scores. The page displays persisted latest score and correct/incorrect/unanswered totals; empty accuracy periods show a dash.

Deterministic tests independently check a known MCQ penalty plus NAT answer (2/3 score), two completed exams (5/3 combined), correct/incorrect/unanswered counts, duplicates, active attempts, empty/legacy zero-question results, cross-user isolation and disconnect/reconnect persistence. A wrong answer followed by a correct retry yields the documented evidence-based mastery of 81 and confidence 0.05; replays add no evidence/reward. Historical correction/recalculation is not exposed as a new admin feature. See the operations runbook for the existing mastery policy and limitations.

## 4. Account data management

Settings now supports a streamed JSON download and confirmed password-reauthenticated deletion. Export includes supported own-account/profile, enrollment/progress, practice/exam/results, mastery, bookmarks/mistakes, plans/tasks, notes/projects/reviews/certificates, rewards, notifications, conversations, analytics/report records and safe session/provider metadata. It excludes password hashes, auth/verification/reset secrets, other users and exam answer-key snapshots. Pagination was tested with 601 notification rows and empty collections. Export is progressive, not a single frozen cross-table snapshot during concurrent activity.

Deletion validates origin, session, current password, exact typed confirmation and rate limits, then atomically removes owned data and revokes sessions using inspected existing cascades. Foreign IDs cannot redirect the operation. Existing shared courses remain. Staff, audit-bearing and billing-bearing accounts require operator review; no unsupported legal-retention assumption was made. Private historical backups require expiry/deletion replay before reactivation. The public privacy page and runbook disclose this policy. Public-launch legal/operator details remain unresolved.

Only disposable test accounts in the isolated restored database were deleted. Tests cover wrong password/confirmation, foreign access, orphan prevention, retained shared/foreign records, staff/audit/billing restrictions, actual UI download/deletion and denial using old session cookies.

## 5. PostgreSQL backup and restore

Executed `node --import tsx scripts/backup.ts staging create`: encrypted custom-format dump, **140,002 bytes**, 46 tables. Artifact: `.local/backups/staging/1791772412742-bdacea17-251b-4a10-b7d0-eeefae3ef53d.dump.enc` (private/Git-ignored).

Executed `node --import tsx scripts/backup.ts staging restore-check 1791772412742-bdacea17-251b-4a10-b7d0-eeefae3ef53d.dump.enc`: successful isolated restore into `codeverse_restore_1791772426577_4bc4b5`; **all 46 table row counts and checksums matched**. Representative source snapshot: two users, eight courses, one enrollment, one lesson-progress record, four exam attempts and three question attempts. Application database and browser tests run against this restored schema with restricted runtime credentials.

Executed `node --import tsx scripts/check-backup.ts`: deliberately corrupted a new copy, confirmed authentication failure/nonzero exit and verified that no database was created. Valid artifacts/source databases remained unchanged.

AES-256-GCM ciphertext and separate keys are Git-ignored. Filenames are unique and exclusively created. Snapshot consistency is shared between dump and integrity checks. **Remaining operations:** install daily/pre-migration scheduling, enforce the 30-day backup target, offsite storage, independent key custody/Windows ACL review, alerts and hosted recovery acceptance. Current files are on one workstation/OneDrive tree; offsite recovery and unattended scheduling are not claimed.

## 6. Error monitoring

Structured timestamped JSON, request IDs, expected-4xx warnings, unexpected-5xx errors, sanitized DB health failure, auth/action/account/analytics failure events, Next request-error instrumentation and fatal process reporting are implemented. Worker failures preserve attempts for retry and update the persistent failure heartbeat. Fatal process failures exit nonzero.

Tests cover unauthorized/error classification without secret payloads, mocked DB failure, a real refused PostgreSQL connection, malformed scheduled-attempt failure/heartbeat, a request-error hook and actual child-process exception/rejection exits. Hosted log shipping, alert delivery, process supervisor and backup schedule are not configured. `worker:status` remains the explicit freshness/failure check; see [operations](RECOVERY_PRIVACY_MONITORING.md).

## 7. Important files

- `server/gate.ts`, `server/transactions.ts`: locking, database deadline guards, adapter serialization retry support.
- `server/gate-analytics.ts`, analytics API/page: consistent personal summaries and real-result UI.
- `server/account-data.ts`, account API routes, `features/profile/account-controls.tsx`, settings/privacy pages: personal export/deletion and policy.
- `server/errors.ts`, `server/observability.ts`, `server/process-monitor.ts`, `instrumentation.ts`, health/auth/action routes, expiration worker: sanitized operational evidence.
- `scripts/backup.ts`, `scripts/check-backup.ts`, `scripts/day3-env.ts`, bounded browser runner, package scripts: recoverability and safe isolation.
- New concurrency, analytics, privacy, monitoring and Day 3 browser tests; existing browser origins generalized for an isolated server; admin test uses a disposable account instead of seeded credentials.
- README, feature status, this report and recovery/privacy/monitoring runbook.

## 8. Command evidence

| Command | Actual outcome |
| --- | --- |
| `npm run with-env -- development db:status` | All 3 migrations applied |
| `npm run with-env -- staging db:status` | All 3 migrations applied |
| `npm run day3 -- test` before Day 3 additions | Original 43 tests passed |
| `npm run day3 -- test --run tests/concurrency.test.ts` | 5 passed after pg-adapter retry fix |
| `npm run day3 -- test --run tests/account-data.test.ts tests/analytics.test.ts tests/monitoring.test.ts` | 11 passed before adding real refused-connection test |
| `npm run day3 -- test:e2e tests/e2e/day3.spec.ts` | 2 passed, including actual download/deletion and HTTP concurrency |
| `npm run day3 -- test:e2e:bounded day2-browser learner-journey gate page-workflows public-pages learner-pages admin-pages preferences` | 7 groups passed; learner journey initially timed out during sign-in navigation, its second check passed |
| `npm run day3 -- test:e2e:bounded day3-browser admin-recovery learner-journey` | All 7 checks passed; final learner-journey rerun passed |
| `npm run day3 -- test` (final) | **60 tests passed in 13 files**, 62.40 seconds |
| `npm run lint` | Passed, no errors or warnings |
| `npm run typecheck` | Passed |
| `npm run build` with `NODE_OPTIONS=--max-old-space-size=2048` | Passed: optimized compilation, TypeScript and all 12 static pages |
| `npm run with-env -- staging build` with `NODE_OPTIONS=--max-old-space-size=2048` | Passed: optimized production build and all 12 static pages |
| `npm run with-env -- staging start:staging` then `npm run with-env -- staging check:day2 prepare` | Passed: local-mail registration/verification/reset, session revocation and two saved attempts |
| Stop staging web server; `npm run with-env -- staging check:day2 expire`; `npm run with-env -- staging worker:expiration --once` | Passed: independent worker processed 2 due attempts, 0 failures, 0 remaining |
| Restart `start:staging`; `npm run with-env -- staging check:day2 verify` | Passed: recovered password/session, consumed-token denial, saved answers, finalized result and late-save denial survive server restart |
| HTTP staging `/api/health`, `/api/account/export`, `/api/gate/analytics` | 200/401/401 respectively; all have request IDs and no-store headers |
| `npm run with-env -- development dev`; `npm run with-env -- development worker:expiration`; `npm run with-env -- development worker:status` | Normal services restored; worker healthy, 0 failed/overdue; development health HTTP 200 |

Initial failures were not hidden: overlapping database calls exposed P2010 serialization retries; the isolated Next server rejected an inherited development migration URL; one Next development run hit a transient empty manifest; the deletion test initially matched both its own alert and Next's announcer. Retry/configuration fixes and a precise UI selector resolved the respective reruns. Typecheck initially caught an outdated instrumentation-context property in a test; lint caught a download anchor/router navigation issue; both source issues were corrected.

Final browser coverage across completed groups: **25 passed** (Day 3: 2; Day 2: 3; admin/recovery: 3; learner journey: 2; GATE: 7; page workflows: 4; public/learner/admin audits: 3; preferences: 1). The audits inspect 16 public, 27 learner and six admin routes at desktop and phone widths, with browser-error and overflow assertions. The new account controls were visually inspected in the phone-width screenshot. The navigation timeout occurred in a development run with Fast Refresh activity; no auth failure was logged, and the unchanged journey passed on a fresh-server rerun. Separate LAN and physical-phone testing was not repeated for Day 3.

The first staging-build invocation was not executed because automatic approval review reached a usage limit. After the user resumed the task, the same reviewed invocation ran and passed. This was an execution interruption, not a build failure. No approval bypass was used.

Git ignore checks confirmed private environment/test files, backup keys/dumps and browser artifacts are excluded. A targeted scan of 200 Git-visible files found no occurrences of configured local credentials. This is not an exhaustive security audit. Real development user accounts were not deleted or reset; disposable account-deletion tests ran only against the isolated restoration database.

## 9. Wednesday blockers and release steps

1. Preserve the verified source as the Wednesday feature freeze; rerun regression after any final fixes. Current final source has passed the complete local suite, static checks and both production builds.
2. Freeze features; run hosted staging acceptance with real HTTPS, secure-cookie/proxy/origin configuration and separate production credentials.
3. Supply/verify an owned email sender domain and DNS. Current Resend test sender is verified only for the owner's inbox, not arbitrary student delivery.
4. Configure supervised web/expiration processes and tested external log/alert routing.
5. Install scheduled backups with offsite encrypted storage, independent key custody, retention enforcement and a hosted restore drill/deletion replay procedure.
6. Finalize operator/contact/jurisdiction and retention policy; physical-phone acceptance remains pending.

The local backend is ready for Wednesday's final validation. Public beta readiness must not be declared from local tests or build success alone; the external launch items above remain open.

## 10. Acceptance checkpoint

- [x] Actual overlapping answer saves, manual submissions and expiration/submission races verified.
- [x] Duplicate finalization, scores, answer evidence and existing rewards prevented in tested races/retries.
- [x] Finalized attempts reject additional answers; stale versions and late saves return explicit conflicts.
- [x] Existing MCQ/MSQ/NAT scoring rules verified.
- [x] Persisted personal analytics and topic mastery checked against controlled expected values.
- [x] Export completeness, pagination, authorization and actual browser download verified.
- [x] Password-confirmed deletion, related-data removal and session revocation tested using disposable accounts.
- [x] Encrypted PostgreSQL backup created; isolated restore and all-table integrity verified.
- [x] Corrupt backup rejected before database creation.
- [x] Backend/worker/fatal error reporting and actual DB refusal tested without secret payloads.
- [x] 60 unit/component/integration tests, 25 browser checks, lint, typecheck and both production builds passed.
- [x] Production-mode local staging restart persistence verified.
- [x] Wednesday blockers, operations and source changes documented.
- [ ] Hosted acceptance, verified sender domain for other students, supervised hosting and external alerts.
- [ ] Automated daily/offsite backups, independently secured keys and enforced retention/deletion replay.
- [ ] Operator/jurisdiction privacy review and physical-device acceptance.
