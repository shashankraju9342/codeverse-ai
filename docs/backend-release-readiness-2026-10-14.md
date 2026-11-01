# CODEVERSE AI — OCTOBER 14 BACKEND RELEASE READINESS

Sprint date: October 14, 2026. Validation executed October 13, ahead of the requested checkpoint. This report separates local engineering evidence from hosted deployment requirements. No production deployment, Git commit/push, database reset or deletion of real accounts was performed.

## 1. Scope and release identity

The frozen beta includes existing verified-account authentication/recovery, published learning/enrollment/progress, the retained Python/Java learning modules, GATE practice/examinations/save/resume/finalization/results/analytics, privacy endpoints, PostgreSQL persistence and operational checks. See BETA_SCOPE.md. All course expansion and unrelated features are deferred.

Git HEAD does not exist; project files are untracked on the initial branch. Existing user work was preserved. The verified source-manifest SHA-256 is `da878171b9cedc363b11b7456912ea3e0a78a027a0ba7320464c6d842d123c27` (206 source files). Documentation and generated `next-env.d.ts` are excluded from the source digest; 234 Git-visible files were scanned with zero configured-secret matches. This targeted scan does not constitute a complete penetration test or secret-history audit.

## 2. Implementation status

| Module                      | Classification                                                         | Evidence and limits                                                                                                                                                                                                                                                                         |
| --------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Authentication and recovery | Verified complete locally; hosted delivery partially implemented       | Existing unit/API/browser flows test registration, verification, resend, token expiry/replay, password policy, reset revocation, session expiry/refresh/logout and role/ownership checks. Prior user-confirmed Resend inbox verification/reset is restricted to the owner's test recipient. |
| Learning                    | Verified complete for frozen supported activities                      | PostgreSQL enrollment, lesson/quiz/exercise/project progress, review and completion gates; full beginner-to-advanced catalog is not complete and remains deferred.                                                                                                                          |
| GATE scoring/concurrency    | Verified locally                                                       | Actual overlapping requests, stale-version conflicts, deadline/lock races, repeat-safe finalization, one XP award, late-save denial and known scoring outcomes. This is not a production load certification.                                                                                |
| Analytics/mastery           | Verified locally                                                       | Deterministic expected exam totals and topic evidence; completed results counted once, active exams excluded from final scores, cross-user isolation and empty data covered. Mastery is an explainable baseline, not a validated predictive model.                                          |
| Account export/deletion     | Verified locally                                                       | Own-data export excludes secrets; password/typed confirmation/origin checks, transaction/cascade behavior and session revocation tested with disposable accounts only. Staff/audit/billing cases require operator review.                                                                   |
| PostgreSQL and migrations   | Verified complete locally                                              | Separate native PostgreSQL 17.11 clusters, four migrations, 55 foreign keys, restricted roles, safe baseline upgrade. Hosted service/TLS acceptance remains unverified.                                                                                                                     |
| Backup/recovery             | Verified manual local recovery; unattended operations not implemented  | Fresh encrypted backup and isolated 48-table checksum/count restore passed, corrupt copy rejected. Offsite storage/key custody, scheduling and retention enforcement remain external gates.                                                                                                 |
| Monitoring/worker           | Application-level behavior verified; hosted operations not implemented | Sanitized errors/request IDs, DB refusal, background failure/heartbeat, unhandled exception reporting and nonzero process exit tested. External alerts/supervision are not installed.                                                                                                       |
| Hosted staging/production   | Blocked                                                                | No hosted target, verified sender domain for students, operator details or approved release artifact supplied. Local staging is explicitly loopback HTTP with private test email.                                                                                                           |

## 3. Security review and fixes

One deployment configuration defect was corrected: hosted environments now refuse startup unless Resend transport/key and a non-test sender are configured. Previously an incompletely configured host could accept registration while delivery failed. Local test mail remains allowed only in explicit loopback staging. Regression tests cover missing credentials, unsupported transport and common test sender addresses. This validation cannot prove provider DNS ownership or inbox delivery.

Existing controls retained: Better Auth password hashing, short-lived single-use verification/reset tokens, reset session revocation, persistent request/address rate limiting, authenticated server-side ownership/role checks, exact-origin mutations, no wildcard credentialed CORS, HttpOnly/SameSite sessions, sanitized logs/responses, safe parameterized queries and published-only course payloads without assessment keys. HTTPS Secure-cookie/proxy behavior must still be checked on the actual hosted origin. CSP retains unsafe-inline for the current application; stronger nonce-based policy is a follow-up, not a claimed completed control.

No legal-compliance certification is made. Operator identity/contact, jurisdiction-reviewed notices, provider retention and deletion replay policy must be finalized before collecting beta-student records.

## 4. Scoring and content provenance

The retained demo MCQ/MSQ/NAT rules were checked against the official GATE 2026 pattern: one/two-mark MCQ deductions of one-third/two-thirds, no negative marks for MSQ/NAT and no partial MSQ credit. Source: https://gate2026.iitg.ac.in/question-paper-pattern.html (checked during this validation). Each attempt retains its configured question snapshot. Historical imports require their own rules/content review. Seeded questions remain labelled demo/original material; authentic PYQ coverage is not asserted.

Tests cover zero/decimal/tolerance NAT, exact MSQ sets, omissions, total marks, repeat submissions, browser retries, autosave/finalization overlap and server-authoritative deadlines. Terminal attempts keep one authoritative result; analytics/rewards do not multiply under tested retries.

## 5. Database and recovery evidence

Both environment checks reported PostgreSQL 17.11, four applied migrations, 55 foreign keys, 11 course records, 93 GATE questions and five tests. Runtime DDL and migration-history access are denied. The disposable baseline upgrade preserved an existing user/saved answer and enforced active-attempt uniqueness; its audit database is codeverse_migration_check_1791867462942.

Fresh staging artifact: 1791867429750-802d1bb2-f49c-47fa-ae6a-80d3f5fd71bf.dump.enc, 179759 encrypted bytes, 48 tables. Restored into codeverse_restore_1791867452424_3fcaa4 with every table's row count/checksum matching. A damaged copy failed authentication before any database creation. Original staging/development data and valid backup artifacts were unchanged. Final unit/integration tests use the new restored application database.

## 6. Testing evidence

| Command                                                                                                                 | Actual outcome                                                                                            |
| ----------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| npm run day3 -- test (baseline)                                                                                         | 66 tests passed in 14 files                                                                               |
| npm run day3 -- test --run tests/environment.test.ts                                                                    | Four configuration tests passed after hosted-mail guard                                                   |
| npm run day3 -- test (final source)                                                                                     | 67 tests passed in 14 files on the fresh restore                                                          |
| npm run with-env -- development check:database                                                                          | Passed                                                                                                    |
| npm run with-env -- staging check:database                                                                              | Passed                                                                                                    |
| npm run with-env -- staging db:status                                                                                   | Four migrations; schema up to date                                                                        |
| npm run with-env -- development check:migrations                                                                        | Passed; disposable baseline upgrade                                                                       |
| npm run backup -- staging create                                                                                        | Passed; encrypted artifact above                                                                          |
| npm run backup -- staging restore-check 1791867429750-802d1bb2-f49c-47fa-ae6a-80d3f5fd71bf.dump.enc                     | Passed; 48 tables match                                                                                   |
| node --import tsx scripts/check-backup.ts                                                                               | Passed; corrupt copy rejected before database creation                                                    |
| npm run lint                                                                                                            | Passed                                                                                                    |
| npm run typecheck                                                                                                       | Passed                                                                                                    |
| npx prettier --check app components features hooks lib server services scripts tests prisma/*.ts *.ts *.mjs *.json *.md | Passed after formatting-only corrections to nine previously flagged files                                 |
| npm audit --omit=dev --json --registry=https://registry.npmjs.org                                                       | Zero known production advisories                                                                          |
| npm ls --omit=dev --depth=0                                                                                             | Passed; no missing/invalid top-level production dependencies                                              |
| npm audit --json --registry=https://registry.npmjs.org                                                                  | Five high-severity development-linter chain entries; not silently suppressed                              |
| npm run day3 -- test:e2e:bounded                                                                                        | Initial run: 26 passed, one cold-compilation timeout, one LAN skip; resolved by the targeted reruns below |
| npm run day3 -- test:e2e:bounded release-journey learner-journey                                                        | Three passed, including the previously timed-out journey                                                  |
| npm run day3 -- test:e2e:bounded page-workflows                                                                         | Five passed, including the new hydration regression                                                       |
| npm run day3 -- test:e2e tests/e2e/lan.spec.ts --reporter=list                                                          | One passed with explicit LOCAL_NETWORK_ORIGIN and isolated LAN test server                                |
| npm run with-env -- staging test:e2e tests/e2e/core.spec.ts tests/e2e/release.spec.ts --reporter=list                   | Three passed after the streamed-form wait correction                                                      |
| npm run with-env -- staging test:e2e tests/e2e/pages.spec.ts --grep 'project drafts wait' --reporter=list               | One passed                                                                                                |
| npm run with-env -- staging test:e2e tests/e2e/day2.spec.ts --reporter=list                                             | Two passed; ownership fixture signup hit 429; isolated rerun below passed                                 |
| npm run with-env -- staging test:e2e tests/e2e/day2.spec.ts --grep 'server denies foreign' --reporter=list              | One passed after the existing rate-limit window reset                                                     |
| npm run with-env -- staging test:e2e tests/e2e/admin-and-recovery.spec.ts --reporter=list                               | Three passed                                                                                              |
| npm run build                                                                                                           | Passed after the application fixes                                                                        |
| npm run with-env -- staging build                                                                                       | Passed; production server started successfully on port 3001                                               |
| node --import tsx scripts/check-release.ts --verify                                                                     | Source digest unchanged, private configuration ignored, zero configured-secret matches                    |

Final distinct browser coverage is 30 passing development checks and 10 passing production-mode local-staging checks, counting reruns once. The route audits covered 16 public, 27 learner and six administrator routes, including phone-width overflow/error checks. Staging commands above use `PLAYWRIGHT_BASE_URL=http://localhost:3001`; LAN testing used `LOCAL_NETWORK_ORIGIN=http://192.168.31.209:3002` with `npm run day3 -- dev:lan --port 3002`. No physical phone was tested.

The initial long learner journey exhausted its cumulative 120-second budget after cold-compiling many development routes. The trace showed completed course/exam/project steps and the admin redirect before the final authorization call timed out. Only that journey now allows 180 seconds in development; production acceptance retains 120 seconds and every assertion remains enabled. Its rerun passed. Other nonfatal output includes the existing pg query-queue deprecation warning and Chrome color-environment warnings.

Production browser testing exposed a test synchronization error: Playwright's `.all()` returned an empty list before the streamed project form existed. The test now waits for all four milestone checkboxes before selecting them; the backend correctly rejected the earlier incomplete submission. Project inputs are also disabled until hydration, with a dedicated delayed-script regression. Rapid staging fixture creation returned 429 under the unchanged authentication limits; paced reruns passed. No rate-limit rows were cleared and no security checks were disabled. The recovery test now reads the correct environment mailbox, and the restored-database test wrapper preserves an explicitly supplied LAN origin. The initially skipped LAN test was then executed successfully.

The full advisory chain is braces → micromatch → fast-glob → @next/eslint-plugin-next → eslint-config-next. The registry suggests a major downgrade; no dependency downgrade or forced audit fix was applied. Keep tooling restricted to trusted project inputs and track the upstream compatible patch. A worker deployment retaining development tooling must account for those installed packages, even though the web production-only audit is clean.

## 7. Staging acceptance and production build

Production-mode local staging passed all 10 selected browser acceptance checks. The combined student journey registered and verified a disposable student, signed in, enrolled and completed a lesson, saved two GATE answers, closed/relaunched the actual Chrome process, resumed, submitted, checked the independently expected score of 2/3, reviewed analytics, logged out/in and recovered unchanged progress/results. Logout rejected the previous cookie. Expiration testing separately closed the browser, ran the independent scheduled worker, verified an EXPIRED result with the same score, rejected late saves and checked exactly one XP award.

`npm run build` and `npm run with-env -- staging build` both passed after the application corrections (12 static pages generated). The built staging server started successfully. Subsequent edits were limited to browser-test synchronization and documentation; final lint/typecheck and the affected production browser journey passed.

Staging uses its dedicated PostgreSQL database and explicit local email transport. It is a loopback HTTP staging equivalent, not a hosted deployment. Prior live email evidence is the owner's user-confirmed inbox verification/recovery, not delivery to general students. Automated viewport/browser-process testing is distinct from physical-device or hosted HTTPS acceptance.

The following restart sequence was executed successfully with new, labelled synthetic accounts; private checkpoint files remain Git-ignored:

| Command / action                                                        | Result                                                                                                                                                           |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| npm run with-env -- staging check:day2 prepare                          | Registered, verified, recovered password, revoked old session and saved two exams                                                                                |
| Stop staging web process; npm run with-env -- staging check:day2 expire | Advanced only the synthetic short-exam deadline                                                                                                                  |
| npm run with-env -- staging worker:expiration --once                    | Web stopped: one attempt processed, zero failures, zero remaining overdue                                                                                        |
| npm run with-env -- staging check:persistence prepare                   | Stored profile/role, enrollment, lessons, two exercise submissions, quiz, project draft, active answers and submitted result                                     |
| docker compose -f compose.native.yaml restart staging                   | Restarted only staging PostgreSQL; retained volume and development service                                                                                       |
| docker compose -f compose.native.yaml up -d --wait staging              | Database healthy                                                                                                                                                 |
| npm run with-env -- staging start:staging                               | Production-mode server ready                                                                                                                                     |
| npm run with-env -- staging check:day2 verify                           | Verification, recovered password/session, consumed tokens, active answers and expired result survived; old password/session/token replay and late saves rejected |
| npm run with-env -- staging check:persistence verify                    | Exact application snapshot unchanged; HTTP session/course/dashboard/results, idempotent retries and origin/anonymous denial checks passed                        |
| npm run with-env -- staging worker:expiration --once                    | Zero processed, zero failures, zero remaining overdue; no duplicate finalization                                                                                 |
| npm run with-env -- staging worker:status                               | Healthy heartbeat, zero overdue attempts                                                                                                                         |

Staging's one-shot worker checks do not install a supervised service. The user's development web application and continuous local worker are retained; staging acceptance processes can be stopped after validation.

## 8. Deployment and rollback

See BETA_DEPLOYMENT_ROLLBACK.md for infrastructure/environment contract, migration/build/start commands, independent worker requirements, health/smoke checks, backup/monitoring gates, compatible artifact rollback and isolated database recovery/cutover. There is no previous Git release to name. Establish an immutable candidate and previous compatible artifact before an upgrade; for a first launch retain a maintenance/offline fallback. No rollback migration or production restore was executed.

## 9. Remaining issues by severity

- P0 application defect: none identified in the completed local validation. Hosted behavior is still unverified and the launch gates below must be resolved before invitations.
- P1 launch gate: verified owned sender domain and real verification/reset delivery to beta recipients.
- P1 launch gate: hosted HTTPS web/database acceptance, supervised worker restart/heartbeat monitoring and verified external alerts.
- P1 launch gate: scheduled independent backups, protected key custody, retention/deletion replay and hosted recovery drill.
- P1 release-process gate: immutable release artifact and tested deployment/rollback target; current repository has no commit history.
- Operator/privacy gate: publish real identity/contact and reviewed retention/rights procedures. This report does not determine legal compliance.
- P2: development-linter advisory chain, pg adapter future compatibility, physical mobile verification, bounded load/capacity measurements and optional stronger CSP. Reassess severity if the hosting exposure changes.

## 10. Deferred scope

Further course expansion; complete beginner-to-advanced catalog; arbitrary learner-code execution; comprehensive official PYQ import/licensing; calibrated ranks; payments/uploads; optional live AI/OAuth; advanced CMS/proctoring/offline synchronization. Existing working features and records remain intact.

## 11. Final acceptance and recommendation

**CONDITIONALLY READY — BLOCKERS REQUIRE APPROVAL OR REMEDIATION.** The frozen backend passes the available local engineering acceptance checks. It is not yet ready for public registration or general student invitations: the hosted email and operations requirements below remain mandatory. No deployment authorization is inferred from this report.

- [x] Release scope frozen.
- [x] Days 1–3 implementation audited against code and actual tests.
- [x] All critical local test suites executed; initial failures resolved and affected checks rerun.
- [x] Registration and login tested.
- [x] Email verification tested locally; earlier live owner-inbox confirmation retained with its recipient limitation.
- [x] Password recovery tested, including token replay and session revocation.
- [x] Session and role permissions tested.
- [x] Course enrollment and supported progress tested.
- [x] GATE exam start and answer saving tested.
- [x] GATE manual submission tested.
- [x] Automatic expiration tested independently of the browser and web process.
- [x] Supported GATE scoring verified with known outcomes.
- [x] Duplicate finalization prevented in tested replay/race cases.
- [x] Actual concurrent requests verified.
- [x] Student analytics and baseline mastery verified against controlled records.
- [x] Account export and deletion verified using disposable accounts.
- [x] PostgreSQL persistence confirmed after backend and database restart.
- [x] Isolated PostgreSQL restore test confirmed.
- [x] Local security checks completed; tooling advisories and hosted checks remain explicitly open.
- [x] Local staging student journey passed.
- [x] Production build passed.
- [x] Deployment instructions completed.
- [x] Rollback procedure documented; no hosted rollback claim.
- [x] No unresolved P0 application defect identified within tested scope.
- [x] Final release-readiness report generated.
- [ ] Verified sender domain and real delivery to beta-student recipients.
- [ ] Hosted HTTPS/proxy/cookie and PostgreSQL TLS acceptance.
- [ ] Supervised expiration service and tested external alert delivery.
- [ ] Scheduled offsite backups, protected keys, retention and hosted restore drill.
- [ ] Approved immutable release artifact, operator details and hosted deployment/rollback acceptance.

## 12. Important files changed

- `server/environment.ts`, `tests/environment.test.ts`, `.env.example`: reject incomplete hosted email configuration while preserving explicit local staging.
- `features/projects/project-form.tsx`, `tests/e2e/pages.spec.ts`: disable draft inputs until hydration and validate delayed-script behavior.
- `tests/e2e/core.spec.ts`: wait for streamed milestone controls; allow the longer measured cold-development journey.
- `tests/e2e/release.spec.ts`: integrated learning/GATE/browser-restart/logout/login acceptance.
- `tests/e2e/admin-and-recovery.spec.ts`, `scripts/day3-env.ts`, `scripts/check-browser.ts`: environment-aware mailbox, explicit LAN-origin forwarding and inclusion of release/hydration regressions.
- `scripts/check-release.ts`: private-config ignore checks, configured-secret scanning and source SHA-256 identity without requiring an unauthorized commit.
- `docs/BETA_SCOPE.md`, `docs/DEPLOYMENT.md`, `docs/BETA_DEPLOYMENT_ROLLBACK.md`, this report: freeze, accurate delivery status, deployment/rollback instructions and evidence. Nine pre-existing formatting failures were corrected without functional changes.
- No new schema migration, dependency upgrade, production deployment or remote repository change was made during final validation.

## 13. Exact remaining deployment steps

1. Choose and authorize the hosted staging/beta environment; record an immutable artifact/configuration version and maintenance/rollback target.
2. Verify an owned sender domain with Resend, privately configure credentials and test verification/recovery delivery to permitted beta recipients on the real origin.
3. Configure dedicated persistent PostgreSQL with verified TLS, restricted runtime/migration identities and reviewed migrations; run the HTTPS/proxy/session smoke checks in the runbook.
4. Install and restart-test the independent expiration service, external health/worker alerts, scheduled encrypted offsite backups, key custody and retention. Demonstrate isolated restore and deletion replay on that infrastructure.
5. Publish the operator's real identity/contact and reviewed privacy/retention procedures; run hosted student acceptance, physical mobile checks and a bounded expected-load trial.
6. Resolve any hosted acceptance defect, obtain explicit deployment/invitation approval and then invite a controlled beta group. No new courses are required to close this backend release checkpoint.
