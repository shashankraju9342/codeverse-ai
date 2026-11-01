# Native PostgreSQL development and local staging

Requirements: Docker Desktop running Linux containers, the repository's Node/npm dependencies, and Chrome for browser tests. This runs native PostgreSQL 17 in containers with persistent named volumes, not embedded PGlite. No production or public hosting is created.

## Initialize once

```sh
npm run setup:native
npm run with-env -- development db:migrate
npm run with-env -- staging db:migrate
npm run with-env -- development db:seed
npm run with-env -- development db:seed-gate
npm run with-env -- staging db:seed-content
npm run with-env -- staging db:seed-gate
npm run with-env -- development check:database
npm run with-env -- staging check:database
```

Setup preserves existing credentials/databases. It generates private `.env.native`, `.env.staging` and `.local/native/*.secret` files. Never commit or publish these files, print their contents in logs, or include `.local` in deployment artifacts. Windows file protection follows the current user's directory ACL; POSIX mode flags do not create Windows ACLs.

| Environment   | Database              | Binding        | Config       | Application    |
| ------------- | --------------------- | -------------- | ------------ | -------------- |
| Development   | codeverse_development | 127.0.0.1:5440 | .env.native  | localhost:3000 |
| Local staging | codeverse_staging     | 127.0.0.1:5441 | .env.staging | localhost:3001 |

Each environment has a separate cluster, volume, passwords and auth secret. `codeverse_app` has data access but no schema creation, superuser, role creation or database creation privileges. `codeverse_migrator` owns the schema and is used only by migration tooling. Run `check:database` after migrations to verify grants and restrict Prisma history to the migrator.

Both database ports bind only to loopback. Local container connections use SCRAM passwords without TLS; hosted connections must use verified TLS. Local staging explicitly permits HTTP on loopback only; hosted staging/production require HTTPS. Cookie Secure behavior follows the configured HTTPS origin, and session cookies remain HttpOnly/SameSite. Real HTTPS/domain/proxy behavior must still be verified after hosting.

## Run

```sh
npm run with-env -- development dev
npm run with-env -- staging build
npm run with-env -- staging start:staging
```

Staging uses `NODE_ENV=production` and a separate `.next-staging` build directory. Never set `NODE_ENV=staging`. Day 2 adds an explicit `EMAIL_TRANSPORT=local` test mailbox exception only for loopback staging with `LOCAL_STAGING=1`; messages go to ignored `.local/mailbox-staging.ndjson`. This runs the real verification/recovery lifecycle without delivering external email. Hosted environments reject this transport and require a live provider. Demo account seeding remains forbidden in staging. See [authentication and worker operations](AUTH_AND_WORKER.md).

On this memory-constrained Windows workstation, run heavy checks sequentially. Stop any app on port 3000 and run `npm run test:e2e:bounded` for browser verification. It runs all existing local browser assertions in fresh-server batches, with a 2 GiB Node heap per compiler and private logs under `.local/browser-batches`. The LAN case still requires its separate LAN run below; it is explicitly skipped in loopback batches. The runner stops only server processes it creates and never resets database data.

The runner sets `DISABLE_DEV_MEMORY_RESTART=1` only in its child environment. This disables Next's development-only automatic restart at 80% heap usage, which otherwise interrupts active requests. The Node heap limit remains in place. A single broad run with a 1.25 GiB heap exhausted compiler memory, so that command is not the recommended workflow. Normal development starts retain Next's default restart protection, and production startup is unaffected. No application timeout, test assertion, authentication or database security check is disabled.

The runner loads exactly the selected file before Next/Prisma starts and validates the target. Staging must use `codeverse_staging`; production must use `codeverse_production`. Migration and application URLs must target the same host/port/database. LAN origins and demo passwords are rejected outside development. Build separately for each environment because Next.js embeds public variables at build time. Do not promote a local HTTP build to a hosted HTTPS origin without rebuilding.

For compatibility with existing `npm test`, `npm run dev` and `npm run build`, this workstation's `.env` was changed to the native development configuration. The prior `.env` was preserved at `.local/native/legacy.env`. On another workstation, use the explicit environment runner or deliberately copy `.env.native` to `.env` only after backing up any existing configuration. Old PGlite directories are preserved; their learner records are not automatically imported into these freshly seeded databases.

## Verification

```sh
npm run with-env -- development db:status
npm run with-env -- staging db:status
npm run with-env -- development check:migrations
npm run with-env -- development check:persistence prepare
npm run with-env -- staging check:persistence prepare
# Stop app servers, then restart the dedicated databases (no volume removal).
docker compose -f compose.native.yaml restart
# Start development and staging app servers again, then:
npm run with-env -- development check:persistence verify
npm run with-env -- staging check:persistence verify
npm test
npm run test:e2e:bounded
npm run lint
npm run typecheck
npm run build
```

Persistence checkpoints retain synthetic users and a private expected snapshot in `.local/native`. Verification compares account/role/enrollment/progress/answer/result records after restart and tests real HTTP sign-in, session cookies, protected pages, anonymous denial and origin denial. The migration check creates and retains a uniquely named audit database containing only synthetic fixtures. No database is reset or dropped.

## Mobile application access

For a local Wi-Fi check only, set `LOCAL_NETWORK_ORIGIN` in `.env.native` to the machine's current exact LAN origin, such as `http://192.168.31.209:3000`. Run `npm run with-env -- development dev:lan`, then `npm run with-env -- development test:e2e -- tests/e2e/lan.spec.ts`. Reset the value to empty and restart normal development afterward. Auth and application API calls are relative; credentialed wildcard CORS is never enabled. Database ports remain loopback-only.

A browser on this computer reaching the LAN address is not proof that a physical phone can cross Wi-Fi isolation or Windows Firewall. Phone testing on the same trusted Wi-Fi remains a separate manual check. No GitHub mobile permissions or Codex Cloud authorization settings are changed by these application settings.

## Stop safely

Stop Next with Ctrl+C, then `docker compose -f compose.native.yaml stop`. Resume with `docker compose -f compose.native.yaml up -d --wait`. Do not use `down -v` or reset commands: those remove persistent data. These named volumes are persistence, not a backup; backup/restore validation remains Tuesday's work.
