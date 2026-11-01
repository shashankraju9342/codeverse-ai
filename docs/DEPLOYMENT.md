# Deploying Codeverse AI

## Current delivery

October 11 update: native PostgreSQL development and a separate production-mode **local** staging environment are configured; see [native environment instructions](NATIVE_ENVIRONMENTS.md). This is not hosted deployment. Use `APP_ENV=production` and a dedicated `codeverse_production` database for production, or `APP_ENV=staging` with `codeverse_staging` for staging. Remote database URLs require verified TLS. Migration credentials must target the same database and should be supplied only to release tooling; runtime uses the restricted application role.

The application runs locally and produces an optimized Next.js production build. It has not been deployed to a public hosting account. Resend delivery to the owner's test inbox was verified; an owned sender domain for other students, hosted infrastructure, OAuth and AI integrations remain unverified. Follow the [limited-beta deployment and rollback runbook](BETA_DEPLOYMENT_ROLLBACK.md) and the final release-readiness report before inviting real students.

## Vercel + managed PostgreSQL

1. Create a PostgreSQL database on your chosen provider (for example Neon, Supabase or Railway). Use an application-specific least-privilege database user, TLS and backups. Use a pooled application URL appropriate for your provider; use its migration connection when required.
2. Import the repository into Vercel as a Next.js project. Use Node.js 22.12+ or 24 and the npm lockfile.
3. Set `DATABASE_URL`, a randomly generated `AUTH_SECRET` of at least 32 characters, and `NEXT_PUBLIC_APP_URL` to the exact production HTTPS origin. Do not expose secrets with `NEXT_PUBLIC_` prefixes.
4. Configure Resend with a verified sender domain and set `EMAIL_TRANSPORT=resend`, `RESEND_API_KEY` and `EMAIL_FROM`. Registration requires email verification in every environment. Provider failures emit sanitized delivery-error events while recovery/resend responses stay generic. Hosted environments never write private reset links to local disk. Confirm live inbox delivery before release.
5. Run `npm ci`, `npm run db:generate` and `npm run db:migrate` against the intended production database from a trusted release environment. Review and back up the database before future migrations. Do not run demo seeding against production.
6. Use `npm run build` as the build command. Vercel handles application startup. For self-hosting, use `npm start` behind an HTTPS reverse proxy.
7. Review the original introductory content, then run `npm run db:seed-content` to initialize categories, courses, taxonomy, practice questions and achievement definitions without demo accounts. Register and verify the first operator account; bootstrap it with `npm run admin:bootstrap -- verified-email@example.com`. Sign in again after bootstrap and manage content through the protected admin console. The ordinary `db:seed` command creates development accounts and must not be used in production.
8. Verify `/api/health`, registration/verification, password recovery, role checks, course enrollment, quiz submission, GATE scoring and test resume on a staging deployment before opening registration publicly.

### Google OAuth

Configure the authorized origin and redirect URI in your Google OAuth application. The callback path is `/api/auth/callback/google` on the configured application origin. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. The button is hidden until configuration exists. Google login was not live-tested without credentials.

### AI provider

Set `AI_API_KEY`, `AI_MODEL` and an HTTPS `AI_BASE_URL` that supports the adapter's `/chat/completions` request. Prompts stay server-side until sent to that configured provider. The fallback is visibly labeled and does not pretend to generate intelligent answers. Review provider retention terms and publish the relevant privacy disclosure. The remote provider has a 30-second timeout and a per-user database-backed request limit.

### Uploads and payments

The repository defines interfaces, validation and environment categories but does not expose file upload, checkout or webhook endpoints. Complete these integrations before enabling premium courses or uploads. A storage implementation must add signed upload tickets, content inspection, malware scanning and ownership checks. Payment implementations need verified signatures, replay-safe webhook storage and transactional entitlements.

## Operational requirements before a public launch

- Replace the development legal/contact notices with the real operator, support channel, retention policy and jurisdiction-appropriate reviewed terms.
- Keep production secrets outside source control. Rotate them if exposed. Do not copy `.local/` or local demo credentials into deployments or build artifacts.
- Exercise backup and restore on native PostgreSQL. The embedded local database is not an operational recovery plan.
- Configure trusted proxy/IP handling for Better Auth according to your hosting environment so attackers cannot spoof rate-limit identity through untrusted forwarding headers.
- Deploy all instances with the same trusted origin and secret. Authentication and mutation limits use atomic PostgreSQL writes shared across instances.
- Configure monitoring for errors, latency, email delivery and database connection exhaustion. The logger currently emits minimal structured error events; a hosted monitoring provider is not wired in.
- Run periodic maintenance for expired records. Define retention and deletion/export procedures for personal learning data before accepting real users.
- Deploy the independent `worker:expiration` service (or schedule its `--once` command every minute) and monitor `worker:status`. A serverless web deployment does not run it automatically. See [worker operations](AUTH_AND_WORKER.md); hosted worker supervision remains a deployment requirement.
- Review content accuracy, question authorization, accessibility, performance and dependency advisories. The original question bank is not an official PYQ collection or complete GATE syllabus.
- Verify concurrency on native PostgreSQL and load-test expected enrollment/exam traffic. The local test run is not a scalability certification.

## Development-tool advisories

The dependency audit initially flagged transitive database-tool packages. The lockfile overrides `deepmerge-ts` to 8.0.2 and `mysql2` to 3.24.5; database generation, migration, tests and build were rechecked afterward. The remaining known advisory chain is the development linter's `braces` → `micromatch` → `fast-glob` dependency. The registry offered no patched `braces` release at the time of inspection. Do not downgrade Next.js just to suppress an audit count. Keep tracking the upstream patch and avoid feeding untrusted recursive glob patterns into the linter.
