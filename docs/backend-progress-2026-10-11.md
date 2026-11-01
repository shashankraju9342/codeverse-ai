# CODEVERSE AI — October 11 backend sprint

Target deadline: Wednesday, October 14, 2026 (Asia/Calcutta). Scope: Sunday's database/staging foundation only. No production deployment, commits, pushes or remote settings changes.

**Status: completed for the local Sunday checkpoint.** Native PostgreSQL and the local staging equivalent are working and verified. This is not completion of the Wednesday beta or a claim of hosted staging deployment. Development is left running at http://localhost:3000; staging was stopped after acceptance to conserve memory. Both database containers remain running.

## Assigned checkpoint

Freeze beta scope; inspect architecture/history; configure native PostgreSQL development and staging; validate migrations and persistence; verify mobile changes; run existing tests, static checks and production builds; document actual results and blockers.

## Architecture and starting state

- Next.js 16.4 App Router / React 19 / TypeScript; Prisma 7.10 with the pg adapter; Better Auth; Zod; Vitest and Playwright/Chrome.
- Server components read persistent data; authenticated action routes implement learning and GATE writes. Serializable transactions and idempotency already protect scoring/rewards. These working systems were retained.
- The previous local database was disk-backed embedded PGlite, not native PostgreSQL. Docker was installed but its daemon was stopped. Docker Desktop started successfully; native PostgreSQL installation through Docker required no Windows PostgreSQL service.
- Git has no commits on its initial master branch; application files are untracked. There is no commit history to diff. Review used current files and the October 10 verification records. No claim of historical Git comparison is made.
- Recent mobile code already included exact LAN origins, relative browser APIs, `dev:lan`, and a UUID fallback for insecure LAN HTTP. The LAN browser test was absent on disk and has now been added.

## Implemented

- [Frozen beta scope](BETA_SCOPE.md): accounts, learning progress, GATE creation/attempts/save/resume/scoring/results/analytics, persistence, security and required tests. Existing features retained. Payments, media uploads, remote code execution, comprehensive official PYQs and advanced commercial features deferred.
- `compose.native.yaml`: separate persistent PostgreSQL 17 development and staging clusters; host ports 5440/5441 bind only to loopback. Actual server version verified: PostgreSQL 17.11.
- `scripts/setup-native.ts`: generated private credentials, non-superuser runtime/migration roles, environment-specific databases, repeatable non-destructive initialization, guarded local targets. No existing tables or volumes reset/deleted.
- Environment validation rejects staging/production database-name mismatches, migration-target mismatches, development LAN settings, demo credentials, missing secrets, insecure hosted origins and unverified remote database TLS. Production-mode processes require an explicit application environment.
- `scripts/with-env.ts`: explicit development/staging selection, with staging using `NODE_ENV=production`; independent `.next-staging` artifacts.
- Database, migration-upgrade, persistence and HTTP integration check scripts; environment regression tests; LAN/mobile browser regression.
- Removed the legacy Compose file's shared default password. `.env.example` uses placeholders. Private configuration, fixtures and generated artifacts are ignored.

## Native PostgreSQL and migrations

| Item | Development | Local staging |
| --- | --- | --- |
| Database | codeverse_development | codeverse_staging |
| Native binding | 127.0.0.1:5440 | 127.0.0.1:5441 |
| Application role | codeverse_app (restricted) | codeverse_app (different credentials/cluster) |
| Migrations | Initial + gate_attempt_saves applied | Initial + gate_attempt_saves applied |
| Foreign keys | 51 verified | 51 verified |
| Seeded content | 8 courses, 93 questions, 5 tests | Same content; no demo account seed |

`db:status` reported both schemas up to date. The baseline-upgrade check inserted a synthetic user and saved attempt before applying the second migration; their data survived, new columns received expected defaults, and the partial unique index rejected a second active attempt. Audit databases are retained. An early version of the new test fixture incorrectly referenced a nonexistent GateBranch.slug column; the fixture was corrected and the check passed. The migrations themselves did not require edits.

The application role was verified to have no superuser, role-creation, database-creation or public-schema table-creation privilege. Access to Prisma migration history was revoked and rejection verified. Connections use local loopback/SCRAM credentials; hosted verified TLS is still a deployment check.

## Data preservation

The workstation's `.env` now selects freshly seeded native development storage. Its previous configuration is preserved at `.local/native/legacy.env`. All old PGlite directories remain untouched; their historical learner data has **not** been imported or recovered into native PostgreSQL. Synthetic persistence checkpoints are deliberately labelled and retained in each isolated database; their private manifests are Git-ignored. Native Docker volumes persist across restarts but do not replace backups.

## Staging boundaries

Local staging runs an optimized production build at http://localhost:3001 against its separate database. HTTP/loopback is an explicit local-only exception; hosted staging/production require HTTPS. Real preverified synthetic accounts can sign in and receive HttpOnly/SameSite cookies. Authenticated course enrollment and repeat-safe result submission are checked along with page reads, anonymous rejection and untrusted-origin rejection.

Live email verification is not bypassed: production-mode staging has no development mailbox fallback. Live signup/reset delivery is Monday's provider-dependent work. No public staging URL is claimed. Hosting, HTTPS, domain/proxy/cookie behavior and live delivery remain external deployment validation.

## Mobile boundaries

Browser APIs are relative, so they follow the page's origin. Application/auth trusted origins are exact; credentialed wildcard CORS is not configured. LAN origin settings apply only in development; the database remains loopback-only. The browser regression uses the real LAN HTTP address at 390px width, including sign-in/session persistence, insecure-context UUID generation via GATE submission and malicious-origin rejection.

Physical phone access remains pending; a browser on this computer cannot prove Wi-Fi/router isolation or Windows Firewall permits a separate phone. No firewall weakening, GitHub mobile authorization or Codex Cloud account changes are part of this sprint.

## Verification ledger

| Executed command | Actual outcome |
| --- | --- |
| `npm run setup:native` | Both persistent native databases initialized successfully |
| `npm run with-env -- development db:migrate` | Both migrations applied |
| `npm run with-env -- staging db:migrate` | Both migrations applied |
| `npm run with-env -- development db:status` | Schema up to date |
| `npm run with-env -- staging db:status` | Schema up to date |
| `npm run with-env -- development db:seed` / `db:seed-gate` | Development demo accounts/content seeded |
| `npm run with-env -- staging db:seed-content` / `db:seed-gate` | Staging content seeded without demo accounts |
| `npm run with-env -- development check:migrations` | Existing synthetic data preserved during baseline upgrade; unique active-attempt constraint verified |
| `npm run with-env -- development check:database` | Native version/schema/content/privilege checks passed, including after Docker restart |
| `npm run with-env -- staging check:database` | Same checks passed on separate staging cluster, including after Docker restart |
| `npm run with-env -- development check:persistence prepare` | Actual learner/progress/saved-answer/result checkpoint stored |
| `npm run with-env -- staging check:persistence prepare` | Separate staging checkpoint stored |
| `docker compose -f compose.native.yaml restart` followed by `npm run setup:native` | Both native clusters restarted; setup reused existing databases and credentials |
| `npm run with-env -- staging start:staging` | Rebuilt production-mode staging started at loopback port 3001 |
| `npm run with-env -- staging check:persistence verify` | Stored records unchanged after database/backend restarts; authenticated HTTP/session/learning/result checks passed |
| `npm run with-env -- development dev` | Native development server restarted on loopback port 3000 |
| `npm run with-env -- development check:persistence verify` | Stored records unchanged after database/backend restarts; authenticated HTTP/session/learning/result checks passed |
| `npm run lint` | Passed on final source candidate |
| `npm run typecheck` | Passed on final source candidate |
| `npm test` | Final run: **33 passed across 6 files** |
| `npm run test:e2e` | Initial broad runs failed; resource and hydration causes recorded below |
| `npm run test:e2e:bounded` | 19 local checks passed, populated admin page failed, LAN case explicitly skipped |
| `npm run test:e2e:bounded -- admin-pages` | Corrected populated admin fixture/layout passed; all 20 local checks passed across these runs |
| `npm run test:e2e -- tests/e2e/lan.spec.ts` with exact LAN origin and `dev:lan` | 1 passed at http://192.168.31.209:3000 |
| `npm run build` | Final source build passed, exit 0 |
| `npm run with-env -- staging build` | Final staging build passed, exit 0 |

An earlier 1.25 GiB bounded-heap run passed the hydration regression but Next restarted at its 80% threshold during sign-out, causing a `chrome-error://chromewebdata` navigation failure. Disabling that automatic restart allowed the learner journey to pass, but the single compiler then exhausted its 1.25 GiB heap after six checks; subsequent connection-refused failures were caused by the stopped compiler. These runs are not reported as full passes.

The final verification uses `npm run test:e2e:bounded`: every local browser assertion runs unchanged in fresh-server batches with a 2 GiB compiler heap and controlled `DISABLE_DEV_MEMORY_RESTART=1`. Logs/results are private under `.local/browser-batches`. Normal development retains restart protection; production behavior is unaffected. No database reset, timeout increase or test assertion removal is used.

- Native setup, both migration deployments/status checks, seeds and role/schema checks: passed.
- Baseline-to-current migration with existing data: passed after correcting the new fixture.
- First `npm test`: 32 passed. After the additional environment guard and hydration fix, the final `npm test` run passed all **33** tests.
- Initial `npm run build`: passed. Initial `npm run with-env -- staging build`: passed.
- Initial local staging and development HTTP/persistence checks: passed before the explicit container restart.
- First browser suite: 16 passed, 3 failed, 1 LAN-specific test skipped. Failures were mock navigation, a learner-page database session timeout under severe memory pressure, and preferences save visibility. The second pass reproduced mock navigation before being interrupted to fix the cause.
- Repeated mock navigation exposed a hydration defect: interactive buttons could appear enabled before their handlers attached. The shared button now stays disabled until hydration; a new browser test deliberately delays script downloads. The same protection covers preference submission. Next's documented Webpack memory optimization and sequential verification reduce pressure on this workstation; application timeouts and assertions were not relaxed.
- The final bounded run exposed horizontal overflow in the populated admin project moderation queue at 390px. Action buttons now wrap and long references break within their review entry. A permanent synthetic project/review fixture exercises this populated state. Its first draft used a project slug instead of its database ID; that fixture was corrected, and the targeted rerun passed at desktop and phone widths. The final source passed 33 tests, lint, typechecking and both builds.
- Actual LAN HTTP browser test passed: sign-in, HttpOnly/SameSite session, reload, GATE answer submission using the insecure-context UUID fallback, no horizontal overflow and rejection of an untrusted origin. No physical phone was available.
- Both native clusters were explicitly restarted. Migration status and restricted-role/content checks passed again on each. The rebuilt local staging persistence comparison and HTTP checks passed after those restarts.
- Development then restarted with normal loopback configuration; its stored record comparison and all HTTP integration checks passed too. The original private snapshots were compared, not regenerated after restart.

The separate LAN commands were executed in PowerShell with `$env:LOCAL_NETWORK_ORIGIN='http://192.168.31.209:3000'`, `npm run dev:lan`, and `npm run test:e2e -- tests/e2e/lan.spec.ts`. Only the test server additionally used `$env:NODE_OPTIONS='--max-old-space-size=2048'` and `$env:DISABLE_DEV_MEMORY_RESTART='1'`. These temporary settings are absent from the restored normal development process. Page audits covered 16 public, 27 learner and 6 admin views at desktop/390px widths, in addition to workflow journeys.

Initial typechecking caught environment-helper type annotations; these were corrected and typechecking passed. The first combined lint/typecheck run passed lint, but typechecking was interrupted to reduce memory pressure. Heavy checks are being run sequentially because this workstation has approximately 7.2 GiB RAM.

## Security checks

`git check-ignore` confirmed private environment files, database passwords, persistence manifests and staging artifacts are excluded. The final scan compared actual generated auth/database/demo secrets against 166 Git-visible candidate files and found no matches. Secret values were not printed by the scanner. New legacy setup configuration also generates its connection password instead of embedding a shared default. PGlite remains an explicitly optional loopback development convenience; the actual development/staging acceptance uses authenticated native PostgreSQL. Minimal structured application error logging is retained. No public database binding, unrestricted credentialed CORS or disabled verification was introduced.

## Acceptance checklist

- [x] Wednesday beta scope frozen in `BETA_SCOPE.md`.
- [x] Existing architecture, configurations, current source and available development records inspected; absent Git history explicitly recorded.
- [x] Native PostgreSQL development/staging configured and connected with separate persistent volumes and credentials.
- [x] Actual account/role/enrollment/progress/GATE answer/result writes and reads verified.
- [x] Both migrations applied to both databases; migration status, constraints and baseline upgrade verified.
- [x] Original application records survived database and backend restarts in both environments.
- [x] Local staging equivalent built, started and validated against its dedicated database.
- [x] Accessible mobile regression checks passed, including actual LAN HTTP and desktop/phone-width audits.
- [x] Existing authentication, learning and GATE integrations verified.
- [x] Relevant tests, lint and TypeScript checks passed; browser run history and targeted rerun accurately recorded.
- [x] `npm run build` and staging production build passed on final source.
- [x] Secret ignores, environment isolation and database runtime privileges verified.
- [x] Progress, limitations and Monday–Wednesday remaining work documented.

External checks remain open: hosted staging deployment/HTTPS/proxy cookies, live provider delivery, and a separate physical phone on Wi-Fi. They do not have fabricated pass results. Old embedded learner data is preserved but unimported. Docker briefly failed after a workstation interruption with a transient Unix-socket error, then recovered; no volume or database cleanup was performed. The resource-limited broad browser run was replaced by bounded execution; its failures remain in this record. The new bounded run had one populated-admin failure, fixed and verified by a targeted rerun rather than reported as an all-green full run.

## Remaining roadmap

### Monday, October 12

- Configure a real email sender/provider and verify signup confirmation and one-time recovery delivery on staging.
- Expand session/permission verification under the hosted HTTPS/proxy configuration.
- Add scheduled finalization of expired GATE attempts, including idempotent retries and closed-browser cases.
- Obtain hosting/domain/provider access through environment settings. Do not paste secrets into chat.

### Tuesday, October 13

- Concurrency/load verification for expected exam traffic; broader save/submit race checks.
- Account export/deletion, retention decisions, monitoring and backup/restore drill.
- Decide whether recovery/import of old PGlite learner data is required before beta migration.

### Wednesday, October 14

- Feature freeze; one final regression run on the release candidate; fix remaining blockers.
- Hosted staging acceptance, HTTPS/provider checks, release/rollback documentation and deployment review.
- No production release until core acceptance checks pass and deployment is authorized.

## Important files changed

`compose.native.yaml`, legacy `compose.yaml`, `scripts/setup-native.ts`, `scripts/setup-local.ts`, `scripts/with-env.ts`, `scripts/check-database.ts`, `scripts/check-migrations.ts`, `scripts/check-persistence.ts`, `scripts/check-browser.ts`, `server/environment.ts`, `server/db.ts`, `prisma.config.ts`, `next.config.ts`, `components/ui/button.tsx`, `app/(platform)/admin/page.tsx`, `app/globals.css`, package scripts, environment/ignore files, generated Next TypeScript includes, environment/LAN/hydration/admin tests, README and deployment/scope/environment/progress documentation.
