# Interactive Learning Engine · Python control flow

## Repository audit and implementation decisions

The existing stack is Next.js 16.4.3 / React 19, Prisma 7 with PostgreSQL, Better Auth, Zod, CodeMirror 6, Vitest, and Playwright. Local Next documentation was read before implementation. The working tree already contained Python control-flow, DSA, execution, test-database and UI changes; those were preserved.

| Existing infrastructure | Reuse and boundary |
| --- | --- |
| `/learn/[courseSlug]/[lessonId]`, `Lesson.content` and resources | Keep route, IDs, article content, quizzes, notes and navigation. Add an optional versioned `Lesson.interactive` JSON overlay. |
| `CourseExercise` / `ExerciseSubmission` | Bind assessed blocks to non-required `INTERACTIVE` exercises; reuse submissions for one saved draft per learner/checkpoint/version and immutable assessment attempts. Add nullable evaluation JSON and content version. |
| Exact-answer and human-review grading | Keep existing grading; reject interactive submissions and solution requests through legacy endpoints. Code grading uses isolated execution and server-owned stdout comparison. |
| `CodeEditor` and `executeRemote` | Reuse editor and execution service. Browser QuickJS/SQLite remain their existing worker implementations. Replace unsafe development Python/Java host subprocess fallback with fail-closed behavior and an opt-in isolated Python Docker adapter. Piston remains the configured multi-language path. |
| Authentication, origins and persistent limits | Reuse verified sessions, enrollment checks, staff roles, CSRF origin allowlist, bounded-body handling, database rate limits and no-store responses. |
| Completion / XP / certificates | Existing completion first checks interactive mastery when published, then all legacy required exercises and quizzes. Existing unique XP keys still award lesson/course XP once. No XP for running, clicking, hints, attempts, or preview passes. Existing completed lessons/certificates are grandfathered. |
| Publishing and curriculum quality | Overlay is seeded DRAFT independently of its existing parent lesson. Staff can preview it; learners cannot access it. Separate audited DRAFT → REVIEW → PUBLISHED gate requires the reviewer to pass every checkpoint in preview and the parent curriculum to be published. Existing module quality, quizzes and project approval rules remain. |
| Projects and quizzes | Existing project review and quiz paths remain authoritative. The new concept check is a lightweight assessed block, not a replacement quiz system. |

## Delivered lesson

The overlay attaches to `python-control-flow-loops` in `python-foundations`. It contains a short concept card with an honest narration placeholder, a pre-line loop trace, output prediction, editable booking challenge, exact-fit debugging challenge, fresh delivery-van challenge, concept check and optional tutor. Each assessed block has three progressive hints. Five checkpoints must pass; code checkpoints include public examples and private boundary/empty/invalid-input cases.

The tracer displays source line, variables, zero-based iteration and accumulated console output. It replays authored frames, rather than claiming to debug arbitrary edited Python. Reference frames are checked against actual Python line tracing in Docker.

Public and hidden cases run separately. Expected output is compared in the application after execution; no assertion harness or expected values are put into the learner process. Hidden-case feedback includes only numbered case, status and pass/fail. Hidden stdout, stderr, input, expected output and semantic case names never enter DTOs, stored evaluations, or the tutor. Inputs are necessarily visible to the executing program itself; outbound networking is disabled in the Docker environment.

Work autosaves after 1.2 seconds of inactivity and before execution. Save failures are announced; dirty work triggers a browser unload warning. Source/answers restore from the latest saved work, and assessed outcomes restore separately. Duplicate request IDs reuse an attempt; changed bodies conflict. One assessment per learner may run at a time, stale reservations expire after three minutes, and version changes reject stale submissions. This is synchronous, bounded grading, not a background job queue.

## Content contracts and supported capabilities

`lib/interactive/schema.ts` defines a strict Zod discriminated union. Unknown fields, duplicate blocks/checkpoints, invalid trace lines, invalid answer options, and code challenges without both public and hidden cases are rejected.

| Type | Implementation |
| --- | --- |
| `CODE_TRACE` | Generic authored frame player with native keyboard buttons and state announcements. |
| `CODE_CHALLENGE`, `DEBUG_CHALLENGE` | Existing editor, isolated execution, stdin/stdout tests and persisted results. Python validated end to end; other declared execution languages require their runner validation before rollout. |
| `OUTPUT_PREDICTION`, `KNOWLEDGE_CHECK` | Server-side exact grading with private accepted answers. |
| `AI_TUTOR_PANEL` | Saved-code context, approved progressive hints, misconception/error explanations, optional AI-assisted hint classification. |
| `VISUAL_SIMULATION` | First-class stack/queue/array-search step player with deterministic authored frames; no mastery credit. |
| `GUIDED_PROJECT_STEP` | Explicit unsupported schema contract, honest placeholder rendering, no credit, blocked from publication. |
| `CONCEPT` | Short text card, optional unrecorded narration indicator. |

Tutor AI is deliberately constrained to selecting a misconception label. Only approved authored text is returned, so a provider response or prompt injection cannot deliver solutions. The provider receives the public task, the learner's saved code/question and safe feedback. It never receives hidden tests or answer keys. Credentials remain server-side. Limits: 12 tutor requests/minute, 30 AI classifications/day, 30-second provider timeout; failures and exhausted AI budgets fall back to deterministic hints. Free-form code-generation tutoring and recorded narration are not implemented.

## Installation and review

```powershell
npm run db:generate
npm run db:migrate
npm run db:seed-interactive
docker pull python:3.12-slim
$env:EXECUTION_BACKEND = 'docker'
# Leave PISTON_API_URL empty to choose Docker; a configured Piston URL takes priority.
npm run dev
```

The seed requires the existing Python control-flow lesson and only creates missing overlay data. Reruns preserve editorial changes, work and progress. The additive migration introduces three nullable JSON/version columns and uses `IF NOT EXISTS`. It does not publish, delete, reset or rewrite previous content. To preview, sign in with an enrolled staff account and use the existing lesson URL.

Python containers run as UID 65534 with no network, no host mounts, no capabilities, no new privileges, a read-only root, a 16 MB no-exec temporary filesystem, 128 MB memory/no extra swap, 0.5 CPU, 32-process limit and 64-file limit. CPU time is capped at 3 seconds; total wall time including Docker startup is capped at 5 seconds; combined collected output is capped at 32 KB. Timeout/output violations remove the container including descendants. Use a dedicated runner host for deployment and pin `PYTHON_RUNNER_IMAGE` to a reviewed digest. The locally validated image digest is `sha256:4840d514c583a4d3d8cad3940e68dee6f0f6f3635c12fcd0a3d74c21a5b93a54`.

Piston requests now carry explicit CPU, wall-time and memory limits; response streams are bounded and non-success/signal responses cannot pass grading. Configure output limits in the Piston execution environment as well (the request API does not expose that setting). Its deployed isolation and output configuration must be verified before using it for this lesson; this delivery validates Docker, not a live Piston service. [Piston API and execution documentation](https://github.com/engineer-man/piston#execute-endpoint).

Release remains a deliberate administrator action through the existing action router: `admin-interactive-status`, body `{ lessonId, status: "REVIEW" }`, followed after preview verification by `status: "PUBLISHED"`. No new content is published by the seed or ordinary learner actions. Publishing this overlay does not waive any legacy required exercise, quiz, project or certificate requirement.

## Validation commands

```powershell
$env:TEST_DB = 'pglite'
$env:RUN_ISOLATED_EXECUTION_TESTS = '1'
npm test
npm run check:interactive-browser
npm run lint
npm run typecheck
npm run build
```

The test helper applies all migrations to disposable PGlite and seeds existing content; no learner database is cleared. Docker runtime tests explicitly opt in and never use the host Python interpreter. Browser tests run Chrome against a temporary server/database, verify keyboard controls/editor escape, work restore, all five checkpoint passes, hidden DTO protection, tutor fallback, zero preview XP, 390px mobile layout and release gating, and return the disposable overlay to DRAFT. The production database and live AI provider are not part of those tests.

## Incremental rollout after Python

The next reusable feature should be a constrained `VISUAL_SIMULATION` adapter with deterministic state transitions and assessed prediction checkpoints. Start with DSA queue/stack state, then GATE OS scheduling, while retaining the same attempt/mastery contracts.

| Order | Scope | Required gate |
| --- | --- | --- |
| 1 | Python pilot, one enrolled cohort after editorial review | Monitor failure rates, saved-work recovery and hidden-test false negatives; keep existing requirements. |
| 2 | DSA: queue/stack trace and one algorithm challenge | Validate simulation transitions and algorithm boundary tests. |
| 3 | Java, then C and C++: one control-flow lesson each | Dedicated runtime/compiler images, memory/process limits, compile-error feedback and real runner tests. |
| 4 | SQL: one query challenge | Server-side isolated database snapshots and deterministic row comparison; browser SQLite output cannot establish trusted mastery. |
| 5 | Web: one DOM/CSS task | Sandboxed preview plus isolated browser-based assertions; do not execute learner scripts in the application origin. |
| 6 | GATE OS: one scheduling trace | Deterministic event model and numeric checks with declared tolerances. |
| 7 | ML: one tiny preprocessing/evaluation task | Pinned dependencies, small datasets, seeded randomness and bounded numeric tolerances. |
| 8 | Security and DevOps: one lab each | Dedicated disposable infrastructure, scoped networking and no production credentials; ordinary code runners are insufficient. |

No catalog-wide expansion is included.

## Change manifest

New implementation files:

- `lib/interactive/schema.ts`, `lib/interactive/trace.ts`: versioned contracts, public DTO and authored trace.
- `server/interactive-learning.ts`, `server/interactive-grading.ts`, `server/interactive-tutor.ts`, `server/interactive-quality.ts`, `server/interactive-seed.ts`: access, attempts, grading, tutor, release gate and seed.
- `features/learning/interactive-player.tsx`, `features/learning/interactive.module.css`: reusable lesson player, editor integration, hints, feedback and responsive layout.
- `app/api/learning/interactive/route.ts`, `app/api/learning/interactive/tutor/route.ts`: private authenticated APIs.
- `prisma/curriculum/python/control-flow/interactive.ts`, `prisma/migrations/202611070001_interactive_learning/migration.sql`: draft lesson and additive migration.
- `scripts/seed-interactive-python.ts`, `scripts/check-interactive-browser.ts`: installation and disposable browser verification.
- `tests/interactive-learning.test.ts`, `tests/interactive-player.test.tsx`, `tests/interactive-runtime.test.ts`, `tests/e2e/interactive-learning.spec.ts`, `tests/fixtures/interactive-solutions.ts`: integration, UI, real runtime, browser and private reference fixtures.
- This report.

Existing files changed for this feature:

- `prisma/schema.prisma`: nullable overlay, outcomes and content version.
- `services/execution.ts`, `tests/execution.test.ts`, `lib/ide/languages.ts`: isolated runner, bounded Piston handling, safety regression checks and honest runner label.
- `app/(platform)/learn/[courseSlug]/[lessonId]/page.tsx`: render authorized overlay and retain legacy activities.
- `app/(platform)/courses/[slug]/page.tsx`, `app/api/learning/[courseId]/route.ts`, `server/course-progress.ts`, `server/course-quality.ts`: keep draft overlay bindings out of legacy counts, feeds and quality checks.
- `server/learning.ts`, `server/course-exercises.ts`, `server/actions/admin-actions.ts`: mastery gate, prevent legacy grading bypass and audited release action.
- `.env.example`, `package.json`, `README.md`: configuration, runnable commands and documentation.

Other pre-existing dirty files in the repository were not part of this delivery. Next-generated route type changes are build artifacts rather than authored changes.
