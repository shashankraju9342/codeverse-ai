# Recovery, account data and monitoring operations

This runbook covers the existing native PostgreSQL development/staging clusters. Hosted production operations are not installed by these commands.

## Backups and recovery

```powershell
npm run backup -- staging create
npm run backup -- staging restore-check <filename-from-create-output>.dump.enc
node --import tsx scripts/check-backup.ts
```

Use `development` instead of `staging` for that cluster. Docker Desktop and the existing native clusters must be running. Commands read private native administrator credentials from `.local/native/`; no passwords belong in command arguments. Runtime application users remain restricted. No migration or database reset is performed.

`create` holds a read-only repeatable-read snapshot while computing integrity evidence and invoking PostgreSQL 17 `pg_dump --format=custom --no-owner --no-acl --snapshot=...`. Dump output is streamed through AES-256-GCM directly into a unique, exclusively created `.local/backups/<environment>/*.dump.enc`. The JSON manifest records the authentication tag, checksum, byte size and per-table row counts/checksums. It contains no row contents. Keys are in `.local/backup-keys/`, excluded from Git with all backup artifacts.

`restore-check` authenticates the entire ciphertext and checksum before creating a new, uniquely named `codeverse_restore_*` database. It never accepts an existing destination. `pg_restore --single-transaction --exit-on-error --no-owner --no-acl` restores the database, then every public table is compared to its original snapshot. Application-role privileges are granted only after a matching restore. A private `.local/day3-test.env` is generated for application checks on port 3002, using local email transport and no external provider keys. No source database is changed.

The local restore test compares 46 tables, including users, courses, enrollments, progress and GATE attempts. The checksum aggregation is intended for the current beta dataset; large hosted databases need streaming/incremental validation rather than aggregating all table text in PostgreSQL memory. Restore databases are intentionally retained for inspection; remove only explicitly identified disposable databases after review.

**Operational policy:** take a backup daily and before migrations; retain successful backups for a 30-day technical target. The command reports artifacts older than this target for operator review. Automatic pruning, daily scheduling, offsite replication and recovery alerts are **not installed**. Failed commands emit a sanitized `backup-failed` event and exit nonzero. A scheduler must capture that status and alert an operator. Until hosted scheduling and alerting are exercised, this is a verified manual backup/restore workflow, not an unattended production recovery service.

The current key and ciphertext are separate files on the same Windows workstation/OneDrive tree. File modes are best-effort on Windows; verify Windows ACLs and sync permissions. Before hosting, provision a protected key vault and an independent encrypted backup destination, test access recovery, and ensure backup keys are not copied alongside ciphertext. This sprint does not claim offsite protection or point-in-time recovery.

Restore checklist: decrypt/authenticate, restore to an isolated database, compare integrity, check migration status and runtime privileges, replay deletion requests newer than the backup, rotate/revoke restored sessions as appropriate, run application acceptance tests, then obtain explicit production cutover authorization. Never restore a historical snapshot directly over a live database.

## Account export and deletion

Settings links to `GET /api/account/export`. The response is a no-store JSON attachment, streams 250-record pages and is scoped exclusively to the authenticated account. It includes profile, enrollment/progress, exams/results, mastery, personal notes/plans/projects, rewards and other supported personal records. Password hashes, reset/verification tokens, session/access tokens, provider credentials and exam answer-key snapshots are excluded. Session metadata includes the student's own IP/device information. Export is limited to five requests per hour. Collections are read progressively; for a consistent personal snapshot, finish active learning/exam activity before exporting.

`POST /api/account/delete` requires an authenticated verified student, an approved same-origin request, the current password and the exact phrase `DELETE MY ACCOUNT`. It is limited to five requests per 15 minutes. A serializable transaction checks that the credential has not changed, deletes non-FK verification state and clears reviewer references, then uses the inspected existing learner-owned cascades. Accounts, sessions, credentials, enrollment/progress, exam history, mastery, notes, conversations and rewards are removed; shared curriculum remains. Reusing old cookies cannot restore access.

Staff accounts, accounts with audit records and accounts with billing records require operator review. Passwordless-only accounts need a verified password-recovery/reauthentication path before self-service deletion. No legal retention period is assumed. Hashed rate-limit records expire under the existing limiter; sanitized operational logs and encrypted historical backups are not individually rewritten by the deletion endpoint. The operator must retain/replay an access-controlled deletion record before any historical restore is activated and enforce backup expiry.

Before public launch, the operator must supply the legal entity/contact, applicable jurisdiction and approved audit/billing/deletion policy. The public privacy notice describes current behavior and these limitations; this implementation is not a determination of legal compliance.

## Monitoring

Health, auth, action, analytics and account endpoints return request IDs. Expected 4xx failures log warnings; unexpected 5xx failures log errors. Logs use timestamped JSON events and allowlisted metadata rather than request bodies, raw errors, tokens or private account records. `/api/health` performs an actual database query and returns 503 on failure. Next instrumentation captures unhandled request failures; process-level fatal handlers emit a sanitized event and exit nonzero so a supervisor can restart the failed process.

```powershell
npm run with-env -- development worker:expiration
npm run with-env -- development worker:status
# One scheduled invocation, with nonzero exit on a failed attempt:
npm run with-env -- staging worker:expiration --once
```

Expiration runs independently of browser tabs. Its database heartbeat records sweeps/failures; failed attempts are retained for retry. Run `worker:status` from an external monitor to detect stale/failed sweeps. Connect health checks, `backup-failed`, `database-unavailable`, `PROCESS_FATAL`, `unhandled-request-error` and expiration failures to the hosting provider's log/alert service. Never ship private mailbox files, auth URL query strings or environment files to that service. Hosted log collection, alert delivery, retention and worker/process supervision remain deployment tasks.

## Defined analytics and concurrency policy

Saves use version conflicts (HTTP 409), not silent last-write-wins. The client must reload/reconcile after a conflict. Row locks and serializable retries protect saves/finalization. Deadline checks use the database clock at the write, including lock wait time. Manual and scheduled finalization share a single transaction; existing unique attempt/reward constraints prevent replayed evidence and XP. Repeated submission returns the existing terminal result.

Completed exams contribute their frozen result rows; active attempts do not contribute scores. Subject/topic summaries count correct, incorrect and unanswered rows and sum earned/negative marks. Practice accuracy excludes unanswered questions; exam summaries report them explicitly. Mastery uses the latest response to up to 20 distinct questions: accuracy, evidence volume and speed, with bounded decay when requested by the existing calculation. Confidence is distinct-question evidence divided by 20, capped at one. This is a deterministic baseline, not a validated AI prediction. Historical published-result correction/recalculation is not an exposed administrative workflow.

Demo marking follows the [GATE 2026 question-paper pattern](https://gate2026.iitg.ac.in/question-paper-pattern.html). The scoring engine retains each question's configured marks/penalty in the exam snapshot; MCQ penalties apply, MSQ requires exact matching without partial/negative credit, and NAT uses configured numeric tolerance without negative marks. Historical paper imports must be reviewed against their own published rules.
