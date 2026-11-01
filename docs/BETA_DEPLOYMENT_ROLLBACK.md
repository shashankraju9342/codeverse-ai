# Limited beta deployment and rollback runbook

Prepared for the October 14 checkpoint. This is a deployment procedure, not evidence that hosting or production has been configured. Do not open registration until the release report's external gates are closed.

## Release identity and infrastructure

- Record an immutable source commit, lockfile, source-manifest digest, built artifact/image digest and configuration version. The current repository has no commits; the local SHA-256 manifest is evidence only, not a substitute for an approved release artifact or a previous deployable version.
- Match the validated runtime (Node 24.14.1, npm 11.5.2) or separately validate the chosen supported runtime. Use the lockfile with npm ci. Keep web and worker versions identical.
- Provide an HTTPS origin/reverse proxy, dedicated PostgreSQL 17 database, restricted runtime role, separate migration role, verified TLS, durable storage, and network controls. Local Docker loopback ports are not a hosted database design.
- Supervise the web process and independent expiration worker. Run npm run worker:expiration continuously, or schedule npm run worker:expiration -- --once every minute. The worker requires tsx, currently a development dependency: provision its dedicated service with the full locked dependency installation, or compile and validate a worker artifact before pruning. Do not assume npm ci --omit=dev can run the TypeScript worker/migration commands.
- Install an external health/worker monitor and alert destination; verify delivery to an operator. Provide daily and pre-migration encrypted backups, an independent destination/key vault, retention enforcement and restoration access.

## Environment contract

| Variable                                           | Hosted requirement                                                                                                      |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| APP_ENV                                            | staging or production; never development                                                                                |
| NODE_ENV                                           | production                                                                                                              |
| DATABASE_URL                                       | Restricted PostgreSQL role; database codeverse_staging or codeverse_production; remote sslmode=verify-full or verify-ca |
| MIGRATION_DATABASE_URL                             | Same host/database, separate migration role; inject only into release tooling, not long-running web/worker processes    |
| AUTH_SECRET                                        | Unique cryptographically random value, at least 32 characters; same per environment across web instances                |
| NEXT_PUBLIC_APP_URL                                | Exact HTTPS application origin, set at build and runtime                                                                |
| EMAIL_TRANSPORT                                    | resend                                                                                                                  |
| RESEND_API_KEY                                     | Provider key supplied privately by the operator                                                                         |
| EMAIL_FROM                                         | Owned sender domain verified with the provider; no resend.dev or example sender                                         |
| EXPIRATION_INTERVAL_MS                             | Default 60000; supported range 1000–300000                                                                              |
| LOCAL_STAGING, LOCAL_NETWORK_ORIGIN, DEMO_PASSWORD | Unset in hosted production                                                                                              |

The configuration validator checks missing provider fields and common test senders. It cannot prove DNS verification, provider permissions or inbox delivery: test these on the actual hosted origin with a permitted real recipient. Current live evidence is restricted to the owner's Resend test inbox. OAuth/AI/storage/payments are deferred and must remain disabled unless independently accepted.

## Controlled deployment sequence

1. Obtain deployment authorization; freeze the release artifact and preserve the previous known-good application/configuration artifacts. A first deployment has no prior application rollback: keep the launch private and retain the ability to take it offline.
2. Run npm ci, npm run db:generate, npm run lint, npm run typecheck and the documented isolated test commands. Never run fixture-creating/deleting test suites against production.
3. Create a pre-migration backup with a consistent snapshot, authenticate it and test recovery into an isolated target. Record artifact/key custody and recovery-point time. The repository's backup helper supports local native clusters only; configure/test the provider's equivalent before deployment.
4. Review prisma/migrations and npm run db:status with the release database credentials. Apply only reviewed pending migrations using npm run db:migrate. Do not use db push, migrate reset, destructive rollback SQL or automatic demo seeding. The four current migrations are additive, but assess each future change independently.
5. Remove migration credentials from runtime configuration. Build using npm run build with the target environment. For local staging only, use npm run with-env -- staging build and npm run with-env -- staging start:staging.
6. Start the self-hosted web application with npm start behind its same-host reverse proxy. Its default binding is 127.0.0.1. Container/provider deployments must explicitly validate their required binding/port without exposing the database. Serverless hosting needs a separate worker/scheduler service.
7. Start the supervised expiration worker with the same environment and restricted role. Verify npm run worker:status reports a fresh successful heartbeat, zero failures and an acceptable overdue count. Verify restart-on-crash and host restart behavior.
8. Initialize only reviewed content using the content-only seed process, if needed for a fresh database. Keep demo GATE questions labelled; do not claim authentic PYQs. Register/verify the real operator and use the existing admin bootstrap command deliberately. Never seed shared development passwords.
9. Complete the smoke checks below, verify email/provider logs and external alert delivery, then invite a small controlled group. Do not interpret a successful build as launch authorization.

## Post-deployment acceptance

- GET /api/health returns 200 with no-store and X-Request-ID; controlled database failure produces sanitized 503 and reaches the alert destination.
- Register a disposable acceptance account, receive/consume verification, log in, request/consume recovery, reject old password and old session, and log out. Inspect real HTTPS HttpOnly/Secure/SameSite cookies and proxy origin handling; no wildcard credentialed CORS.
- Enroll, complete a supported lesson/assessment, sign out/back in and verify persisted progress. Verify another student cannot read/write the records.
- Start a labelled demo exam, save mixed MCQ/MSQ/NAT answers, close/reopen the browser, resume, submit and independently verify the result. Exercise version conflicts, repeated submission and late-save rejection using isolated test users.
- Prove a timed attempt finalizes with the browser closed and the background service supervised. Check analytics and exactly one score/reward.
- Export the disposable student's records without secrets; delete only that test account through the reauthentication flow and reject its previous session.
- Verify a phone viewport and at least one physical mobile browser on the hosted HTTPS origin. Keep private auth URLs and account datasets out of monitoring artifacts.
- Record latency/error rates and bounded expected traffic. Existing concurrency tests are correctness evidence, not a capacity benchmark.

## Rollback and recovery

1. Close registration and route users to a maintenance response using the hosting control plane if integrity is at risk. Stop new writes and pause all versions of the expiration worker before a database recovery. Preserve current database/log evidence with restricted access; never print tokens or records into an incident report.
2. For an application-only regression, confirm the previous artifact understands the current schema. If compatible, switch the web AND worker to the previous approved versions, preserve the environment's authentication secret, restart services and run health/auth/course/GATE smoke checks. Do not run down-migrations automatically.
3. If the schema/data is incompatible, keep writes stopped. Restore the verified encrypted pre-change backup into a NEW isolated database using the provider's supported pg_restore/PITR procedure. Do not overwrite the active database. The local rehearsal command is npm run backup -- staging restore-check <artifact>.dump.enc; it creates its own uniquely named target and checks all-table integrity.
4. Review data written since the backup and explicitly approve any recovery-point loss. Replay account deletion/privacy requests newer than the snapshot before activation; revoke or rotate restored sessions as appropriate. Validate schema, ownership/privileges, representative accounts/courses/exams, checksums and application compatibility. Retain the failed database for investigation, never reset it to make checks pass.
5. Obtain explicit cutover approval. Configure the restored database under the environment-specific database-name contract, with verified TLS and fresh restricted credentials as required. Update web and worker connections atomically; start one known-good release and verify health, sessions, learning, scoring, worker heartbeat and backup scheduling.
6. Record incident timeline, artifact versions, backup recovery point, any acknowledged data loss and follow-up fixes. Reopen invitations only after acceptance passes.

An irreversible/destructive migration requires its own recovery plan and approval before deployment. No rollback guarantee is made without a previous compatible artifact and a tested backup. Target recovery time and recovery-point objectives must be set by the operator and demonstrated on hosted infrastructure; no timing SLA is invented here.
