# Codeverse AI

A working Next.js learning platform with real accounts, PostgreSQL-backed progress, an original course library, and GATE CS practice and analysis. This repository implements a substantial working foundation of the master brief. It is **not a claim that the full commercial curriculum or every requested SaaS feature is complete**. See [feature status](docs/FEATURE_STATUS.md) for exact boundaries and [deployment](docs/DEPLOYMENT.md) before public launch.

## Quick start

The October 11 native PostgreSQL workflow is now the recommended development/staging setup. See [native environments](docs/NATIVE_ENVIRONMENTS.md) and the [frozen Wednesday beta scope](docs/BETA_SCOPE.md). The embedded workflow below remains available explicitly for legacy development; it is not staging.

Day 2 adds mandatory verification, recovery/session hardening and an independent GATE expiration worker. See [authentication and worker operations](docs/AUTH_AND_WORKER.md) for mailbox/provider setup, worker startup and restart acceptance. Local email testing is not live inbox delivery.

Requirements: Node.js 22.12+ or Node.js 24, npm, and a modern browser. The lockfile is checked in. Chrome is used by the default Playwright configuration.

```sh
npm ci
npm run setup:local
npm run db:generate
```

Start the local development database in a terminal and leave it running:

```sh
npm run db:local
```

In another terminal:

```sh
npm run db:migrate
npm run db:seed
npm run db:seed-gate
npm run dev
```

Open **http://localhost:3000**. Use this exact hostname because the configured authentication origin is `localhost`, even if the development server also prints a `127.0.0.1` URL.

Development and production builds use Webpack in this Windows workspace. This avoids the repeated Turbopack refreshes and CSS worker startup failures observed here.

`setup:local` generates a random authentication secret and random development password in the ignored `.env` file. It preserves an existing `.env`. The embedded PostgreSQL-compatible PGlite database persists under `.local/postgres`; it is a local convenience, not a production database. For production-equivalent concurrency testing, use native PostgreSQL.

For the older optional Docker service, `docker compose up -d` requires an explicit private `LEGACY_POSTGRES_PASSWORD` and a matching connection string. It conflicts with PGlite on port 5433. Prefer the isolated native workflow on ports 5440/5441 documented above.

`db:local` reads `LOCAL_DATABASE_PATH` from `.env` when set, and checks port 5433 before opening database files to prevent accidental duplicate startup. Stop the database gracefully with Ctrl+C. After the interrupted October 10 verification session, the local configuration points to the fresh seeded `.local/app-verification-1010` database. The earlier `.local/postgres` and `.local/gate-final-1010` directories were preserved but failed to restart; their learner records have not been recovered into the new demo database.

### Demo access

| Account             | Email                 | Password                                      |
| ------------------- | --------------------- | --------------------------------------------- |
| Student             | `student@example.com` | Value of `DEMO_PASSWORD` in your local `.env` |
| Super administrator | `admin@example.com`   | Same development-only value                   |

You can also create your own account through `/sign-up`. The seed contains **no fabricated student performance**. The demo learner begins with zero progress. Lesson completion, question attempts and tests populate the dashboard as you use it.

The seed is repeatable and preserves existing content and accounts. Changing `DEMO_PASSWORD` after the first seed does not silently reset account passwords; use password recovery instead. Demo seeding is blocked when `NODE_ENV=production`. `npm run db:seed-content` initializes content, taxonomy and achievement definitions without creating accounts or requiring a demo password.

Local verification and reset emails are written to `.local/mailbox.ndjson`. This file contains private account links and is ignored by Git. Real production email requires a configured provider; there is no production mailbox-file fallback.

## Architecture

- **Next.js 16.4 App Router**, React 19 and strict TypeScript. Dynamic server components read data; small client components handle forms, chat, practice and the exam timer.
- **PostgreSQL + Prisma 7.10**, with a checked-in initial migration. Prisma uses `@prisma/adapter-pg` and bounded connection pooling.
- **Better Auth** for hashed email/password credentials, persistent sessions, verification, reset and optional Google OAuth. Role and ownership checks run on the server.
- **Tailwind CSS 4**, custom Codeverse design tokens, Radix Dialog, shadcn-style button primitives, Lucide icons and Recharts. Responsive dark/light themes and keyboard search are included.
- **Zod** validates mutations; React Hook Form validates account forms. Typed errors produce safe API responses. Multi-step scoring and rewards run in serializable transactions with conflict retries.
- Server-only adapters isolate email, AI, storage, payments and future remote execution.

### Main folders

| Folder        | Responsibility                                                                         |
| ------------- | -------------------------------------------------------------------------------------- |
| `app/`        | Public, student and administrator routes; authenticated API handlers                   |
| `components/` | Navigation, cards, controls, charts, safe math/text rendering                          |
| `features/`   | Auth, learning, GATE, project, tutor and admin interfaces                              |
| `server/`     | Authentication, authorization, persistence, scoring workflows, imports and rate limits |
| `lib/`        | Pure scoring, mastery, XP, progress and utility functions                              |
| `services/`   | Email and AI providers; disabled storage/payment/execution interfaces                  |
| `prisma/`     | Relational schema, migrations, authored content and repeatable seed                    |
| `tests/`      | Domain, component, database integration and browser tests                              |
| `scripts/`    | Local setup, embedded database, maintenance, first-admin bootstrap and visual QA       |
| `docs/`       | Deployment instructions and honest feature/launch status                               |

## Database

The schema includes account/session/verification records; profiles; categories, courses, modules, lessons and learning paths; enrollments, lesson progress and quizzes; XP transactions and achievements; completion certificates; reviews; projects and submissions; notifications and private notes; conversations; GATE branches, subjects, topics, questions and source metadata; attempts, bookmarks, mistakes, mastery and revision schedules; test definitions and immutable attempt snapshots; study plans and tasks; administrative audit records; rate-limit records; and a future subscription record.

Source metadata is part of the question record. Test snapshots, answer maps and result summaries use JSON intentionally to preserve the exact attempted version. Unique constraints prevent duplicate enrollment, progress, reward events, certificates and import identities. Foreign keys and cascading rules preserve relationships. The full source of truth is `prisma/schema.prisma`.

## Working features

- Registration, login/logout, onboarding, reset, verification, account preferences and private-by-default public profiles/leaderboards.
- Eight authored introductory courses, 32 lessons/checkpoints, three learning paths and three project briefs.
- Enrollment, completion, quizzes, private notes, bookmarks, saved courses, moderated reviews and verifiable print-friendly completion certificates.
- Idempotent XP awards, levels, daily streaks and achievement records.
- GATE CS taxonomy with 11 subjects and 25 topics; 18 original practice questions plus 75 labelled demo questions, two original tests and three demo tests including a 65-question/100-mark mock.
- MCQ negative marking, exact-set MSQ scoring and NAT tolerance; penalties are stored per question and copied into test snapshots.
- Question filtering, explanations after submission, adaptive priority selection, bookmarks, mistake reflections, spaced revision, a 30-day planner and a daily rotating set.
- Timed test save/resume, review flags, server-side deadlines, repeat-safe submission and detailed historical results.
- Real answer accuracy, subject breakdowns, score trends and an explicitly unofficial normalized practice-score estimate after three tests.
- Protected course/module/article/quiz editing, question editing and review, JSON/CSV validation/import, duplicate detection, test creation, project/review moderation, report resolution, role management and audits.
- A browser-sandboxed HTML/CSS/JavaScript playground. Server code execution is disabled.
- A private tutor interface with opt-in conversation storage and a clearly labeled fallback until an AI provider is configured.

## Important mechanics

### Scoring

MCQ awards the question's marks for a correct single choice, deducts its configured penalty for an incorrect answer and scores unanswered questions as zero. MSQ requires an exact set, awards no partial credit and has no negative marking. NAT compares a finite numeric response to the configured value within an absolute tolerance. All scoring happens on the server. Active test pages receive no answer keys.

Practice requests carry an idempotency key. XP for a correct practice question is awarded only once per learner/question. Test completion XP is awarded once per attempt. Lesson, quiz, course and project reward references are unique. Project rewards require an admin approval.

### Mastery and recommendations

Mastery uses the latest answers to up to 20 distinct questions, combining accuracy (70%), evidence weighted by accuracy (20%) and speed weighted by accuracy (10%). It is not a validated ability score. Successful due reviews advance through 1/3/7/14/30-day intervals; same-day repeats do not postpone revision. Adaptive sessions target 40% weak topics, 25% mistakes, 20% due revision and 15% unseen questions, with deduplication and ranked fallback when buckets overlap or lack candidates. See [GATE_CS.md](docs/GATE_CS.md) for the workflows, demo bank, test coverage and limitations.

The practice-score estimate averages up to five recent normalized test scores and requires at least three tests. It is not an official GATE score, percentile or rank prediction. The initial bank has incomplete syllabus coverage, so the interface explains the limitation.

### Test reliability

Starting a test snapshots text, options, scoring keys, marks, subject/topic labels and explanations. Later question edits do not alter that historical snapshot. Answers are debounced and saved on navigation; the UI displays save failures. The server rejects answer writes after the deadline, while submission grades the last successfully saved responses. Auto-submit runs in the open browser; an abandoned expired attempt is finalized when resumed/submitted. A disconnected or closed browser cannot guarantee transmission of unsaved work. This is a practice system, not a proctored examination service.

## Environment

Copy the categories from `.env.example`. Core values are `DATABASE_URL`, `AUTH_SECRET` (at least 32 random characters) and `NEXT_PUBLIC_APP_URL` (the exact trusted origin).

- Google: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`.
- Email: `RESEND_API_KEY`, verified `EMAIL_FROM`.
- Tutor: `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL` for a compatible server-side chat API. No model is silently assumed.
- Storage/payment variables are documented extension points. Their adapters and public checkout/upload flows are intentionally disabled.
- `DEMO_PASSWORD` is for local seeding only. Do not set it on a production deployment.

## Verification

`npm test` probes `DATABASE_URL` and automatically uses an in-memory PGlite database if PostgreSQL is unavailable (or no URL is configured). The test helper applies all migrations, seeds the course/GATE fixtures, and closes the database after the run. It uses the existing Prisma PostgreSQL adapter through a temporary loopback port, so no PostgreSQL installation or service on port 5440 is required.

Set `TEST_DB=pglite` to always use the disposable database (`$env:TEST_DB = "pglite"; npm test` in PowerShell, or `TEST_DB=pglite npm test` in a POSIX shell). Set `TEST_DB=postgres` to require your configured PostgreSQL database and fail instead of falling back. Invalid credentials and configuration errors are surfaced rather than silently replaced. PGlite runs the auth, workflow, and concurrent-request tests; the single test that observes a second PostgreSQL backend's row lock through `pg_stat_activity` is skipped because PGlite multiplexes one backend. Run that test against an isolated PostgreSQL database for full lock-contention coverage.

With the local database initialized:

```sh
npm run lint
npm run typecheck
npm run backup -- staging create
npm run backup -- staging restore-check <artifact-filename>.dump.enc
npm run day3 -- test
npm run day3 -- test:e2e:bounded
npm run build
```

When using external PostgreSQL, the complete test suite includes destructive disposable-account tests and requires the isolated restored database created above. The `day3` runner validates that target, forces local test email, and runs the existing scripts with private isolated configuration. The bounded browser runner starts/stops its own servers; port 3002 must be free. Its LAN group skips unless run separately with a configured LAN origin. `npm run test:unit` runs pure-domain/component tests and local execution checks. `npm run test:integration` runs learning/GATE database workflows. All integration/browser tests use synthetic fixtures and exercise real writes. The PGlite fallback applies to Vitest only; browser tests still require the running app and its database. **Never point this test configuration at production.**

If Chrome is unavailable, install Playwright Chromium (`npx playwright install chromium`) and remove `channel: "chrome"` from `playwright.config.ts`. A platform-specific optional Rolldown binding addresses npm's Windows native-optional-dependency issue while remaining skippable on other platforms.

See `docs/FEATURE_STATUS.md` for the final recorded test results and outstanding dependency advisories. The repository does not treat a successful build as a substitute for launch review.

## Advanced learning batches

The next Python batch, **Python Control Flow, Functions, and Testing**, extends the existing workshop booking receipt with four lessons, twelve required exercises, a twelve-question assessment and **Workshop Booking CLI v2**. It is included in `db:seed-courses` as an atomic additive seed; reruns preserve existing content, learner work and editorial status. See [the Python module delivery report](docs/PYTHON_CONTROL_FLOW_DELIVERY_REPORT.md) for validation and installation boundaries. `npm run check:python-booking` checks only repository-authored local Python examples/tests; it is not a browser pytest runner or a learner grading service.

The [Interactive Learning Engine](docs/INTERACTIVE_LEARNING_ENGINE.md) adds a separately seeded, unpublished overlay to the existing Python loops lesson: trace, editable code, isolated public/hidden grading, saved work, five mastery checkpoints and optional protected tutoring. Run `db:migrate` and `db:seed-interactive`; use `EXECUTION_BACKEND=docker` with the documented Python image for validated local execution. Host Python/Java subprocess execution is no longer allowed. Review the linked report before publishing; legacy lessons, reviews and certificate requirements remain in place.

After applying migrations and seeding the original catalog, run:

```sh
npm run with-env -- development db:seed-courses
npm run with-env -- staging db:seed-courses
npm run with-env -- development check:course-inventory
npm run check:course-examples
```

The course seed adds reviewed Python and Java beginner modules, six staged flagship roadmaps and draft C/C++ records. Existing lesson content, progress and certificates are preserved. Available course records are not necessarily completed beginner-to-advanced curricula; the UI labels partial courses and planned stages.

Open /courses/python-foundations, /courses/java-programming and /courses/roadmap. Enrolled learners can save exercise drafts, take typed quizzes, submit project evidence and resume from PostgreSQL. Administrators review code/project submissions at /admin/learning-reviews and manage publication from the course editor. New rich-content batches are authored in prisma/curriculum and prisma/seed-courses.ts; visual metadata/exercise/project authoring remains limited.

Backend compiler execution and automatic code grading remain disabled until an isolated runner exists. The playground provides local QuickJS JavaScript practice, isolated in-memory SQLite SELECT queries, and sandboxed HTML/CSS/JavaScript preview. These local runs do not award course credit. The example-check script runs only allowlisted repository-authored examples, never learner code. Set COURSE_PYTHON, COURSE_JAVA and COURSE_JAVAC to local interpreter/compiler paths on other workstations.

See [the course delivery report](docs/ADVANCED_COURSE_SYSTEM_REPORT.md) and [the expansion checklist](docs/COURSE_EXPANSION_CHECKLIST.md) for actual counts, test evidence and the next batches. Run course browser checks with npm run day3 -- test:e2e:bounded courses against the isolated restored test database.

## Production deployment and maintenance

The course-first playground at `/practice` includes CodeMirror, stdin, bounded worker execution, real worker cancellation, and owned PostgreSQL projects. Public visitors can practice locally; verified accounts can save/reopen/copy/delete projects. Lesson and exercise links select their language and starter code. Run `npm run ide:assets` to generate pinned worker/WASM files; predev and prebuild also do this. Deployment must include `public/ide-assets`. Apply database migrations before using saved projects. Python/Java and other compiler entries stay visibly unavailable. See [the IDE implementation report](docs/MULTI_LANGUAGE_IDE_REPORT.md) for tested capabilities, browser isolation limits and remaining runner requirements.

Follow [DEPLOYMENT.md](docs/DEPLOYMENT.md) for Vercel with managed PostgreSQL, production email and OAuth configuration. Configure the database, migrate separately, build, then run `npm start` for a self-hosted Node deployment. Do not use `db:local` in production.

After registering and verifying the intended first operator, `npm run admin:bootstrap -- operator@example.com` grants the first super-admin role and revokes that user's sessions. The command refuses to run if a super administrator already exists. Run it only from a trusted administrative environment with the intended database configuration.

`npm run maintenance` removes expired session, verification and rate-limit records. Schedule it through your deployment platform after reviewing retention requirements. No automation is silently installed by this repository.

See [Recovery, privacy and monitoring](docs/RECOVERY_PRIVACY_MONITORING.md) for encrypted PostgreSQL backups, isolated restore validation, account export/deletion and health/worker monitoring. See the [Day 3 checkpoint](docs/backend-progress-2026-10-13.md) for actual verification evidence and remaining hosted-operation requirements.
