# Python Control Flow, Functions, and Testing

Repository delivery: November 7, 2026. This implements the requested next Python Foundations module, extending the existing workshop booking and booking receipt exercises. It is a foundation expansion, not a completed advanced Python course.

## Existing workflow and content inspected

Read the repository AGENTS.md, README, expansion checklist, DSA additive-batch implementation/report, Python values activities and receipt guide, current content schemas, publication quality gate, progress/certificate calculations, exercise submission/reference protection, project and admin review interfaces, and installed Next.js testing guidance. The existing Python module teaches values, cents arithmetic, text conversion, shared objects and inclusive booking boundaries. Those concepts and stable IDs remain intact.

The working tree already contained substantial UI, DSA, execution and test-harness work. This delivery preserves it. The existing exercise player, course navigation, review handlers and current-requirements progress calculations supply integration without new learner-facing backend APIs or schema changes.

## Authored batch

Stable module ID: `python-control-flow`; title: `Python Control Flow, Functions, and Testing`; BEGINNER stage; appended after the current highest Python module position (position 2 in the baseline).

| Lesson ID suffix | Content |
| --- | --- |
| loops | for/while, range, enumerate, dictionary/list traversal, break/continue, counters, termination, ordered booking state |
| functions | arguments/parameters/returns, annotations, pre/postconditions, pure functions, side effects, local/global scope, consistent validation |
| design | parsing/rules/presentation, independent workshop capacities, invalid/empty inputs, nested copying, refactoring and future persistence boundary |
| testing | assertion and unittest examples, optional local pytest, boundary analysis, empty/sold-out/repeated bookings, mutation and regression debugging |
| assessment | Twelve equally weighted questions; 75% pass (9/12), retries and explanatory feedback |

Four substantive lessons each contain a runnable worked example with documented output, guided practice, independent work, common mistakes and takeaways. Twelve required exercises comprise eight exact-response tracing/output/debugging checks and four human-reviewed implementation/test tasks. Exact responses are answer checks, not code-equivalence grading. Coding drafts, submissions, revisions and passes use the existing persisted workflow. Code was not executed by the review endpoint.

Project `python-workshop-cli-v2` retains integer-cent receipts and parse_count while introducing independent catalogs, ordered requests, consistent six-field decisions and a terminal shell separate from the core. All ten requested requirements are explicit. Four milestones and an independent third-workshop extension accompany the acceptance trace, runnable starter test and README/evidence instructions.

The weighted rubric is correctness 40%, edge cases 25%, organization 20%, tests/explanation 15%. Review guidance provides subcriteria, requires at least 80/100 plus all mandatory behaviors, and requires revision for overbooking, shared state or missing tests. Numeric scores are a reviewer procedure recorded in feedback; the platform persists boolean approval, not automated rubric scoring.

## Contracts and answer keys

`prisma/curriculum/python/control-flow/answer-key.md` provides guided/independent answers, the assessment key, reviewer decisions and regression oracles. `activities.ts` stores private exercise/quiz keys. The complete instructor implementation and 14-test local unittest suite are under `reference/` and embedded in the design/testing exercises' private reference fields on installation. Project instructions contain scaffolds and acceptance requirements rather than a complete solution. Reference fields remain protected by the existing passed-exercise endpoint and are excluded from the learner API payload.

Catalog values are nonnegative plain integers, with remaining <= capacity. Quantity accepts untrusted objects for validation but only plain positive integers can book. A result stores the original integer quantity or None for non-integers, ensuring returned records contain scalar values and cannot alias a mutable rejected request. Unknown workshop precedes invalid quantity, which precedes excessive demand. Bad catalog configuration raises ValueError; ordinary customer rejection returns a consistent result. Request container/pair shapes and string workshop IDs are documented core preconditions. The terminal parser supplies those shapes.

`book` and `process_requests` return independent catalogs and nested records, including after rejection or an empty queue. Receipt results are independent snapshots. `format_receipt` returns text; only main performs terminal I/O. The reference handles quit and EOF. State remains in memory; persistence and concurrent booking transactions are not implemented by this educational CLI.

## Integration and preservation

`seedPythonControlFlowModule()` is called by the master `db:seed-courses` command. It resolves the actual Python course ID by slug, locks and rereads that course, checks the published values prerequisite and PARTIAL state, appends stable records in one transaction, runs moduleQuality, and performs first publication using the existing seed convention. Failure rolls back the batch. Later calls return without changing rows, including when an editor has moved the module back to REVIEW.

Only Python course metadata (duration, curriculum version and roadmap) changes on installation. In the baseline it moves from PARTIAL v2 to PARTIAL v3; no full-course certificate becomes eligible. The new module adds 18 requirements: five lesson records, twelve required exercises and one reviewed project. Existing lesson progress, historical certificates, enrollment completion dates and drafts are retained. Current percentage uses the enlarged denominator, as already explained by the course page; it is not a frozen per-enrollment syllabus.

The requested next roadmap is explicit in the project guide and project brief and integrated into the course stages: Files/JSON/exceptions; modules/packages/typing; iterators/generators/decorators; profiling/performance/async I/O; advanced application capstone. These remain planned, not delivered lessons.

The course inventory includes this new module. The existing whole-course integration fixture now models required review exercises and all module projects, instead of assuming every exercise is exact-answer and each course has only one project.

## Validation

| Check | Observed result |
| --- | --- |
| `npm run check:python-booking` | 14 local Python unittest methods passed; ordered/invalid CLI input, receipts, quit and EOF checked; reviewed function references checked |
| Regression sensitivity | The suite failed as expected for three deliberate mutations: strict exact-capacity boundary, shared nested record, reset state between requests |
| `npm run check:course-examples` | All 14 allowlisted Python/Java example outputs verified, including the four new lessons |
| `TEST_DB=pglite npm test` | 166 passed, 1 skipped across 28 files; the existing skip requires PostgreSQL cross-backend row-lock observation, which PGlite cannot provide |
| `npx tsx scripts/check-python-browser.ts` | One end-to-end Chrome test passed: course/module ordering, lesson navigation, failed/passed answer checks, persisted pending code review, denied learner admin action, 100% quiz, project brief and desktop/mobile overflow checks |
| TypeScript and lint | `npm run typecheck` and `npm run lint` passed after final generated-file cleanup; isolated build output is ignored by ESLint |
| Production build | `COURSE_BROWSER_TEST=1 npm run build` passed; compilation, TypeScript, all 20 static pages and build traces completed in the isolated output directory |
| Final reference integration | Five focused module tests passed after embedding complete instructor code/tests in protected solution fields |

Python reference execution used local Python 3.14.4. The teaching syntax requires Python 3.10+. No browser pytest execution was implemented or claimed; pytest is an optional local alternative to built-in unittest. No arbitrary learner code was executed by these checks. The sandbox initially blocked PGlite's loopback socket; integration/browser checks ran outside that sandbox against newly migrated, seeded disposable databases. An initial Java compiler timeout also passed on the outside-sandbox rerun. One concurrent typecheck encountered a disappearing generated development route file; final checking is done after browser/generated-file cleanup.

The browser harness uses a separate `.next-course-test` output directory, preserving the normal running development build. It captures desktop/mobile screenshots under `.local/python-control-flow-browser`, stops its own server, closes the temporary database, and restores only recognized Next-generated TypeScript configuration edits. This directory is ignored by Git and ESLint (the first post-build lint attempt exposed the missing generated-output exclusion; the final run passed). Final next-env.d.ts and tsconfig.json match their original contents. No native development, staging or production database was seeded by this delivery, and no remote publication or deployment occurred.

## Installation

The implementation is ready for the existing repository installation workflow. Before updating a persistent environment, use its documented encrypted backup/restore verification, then `npm run with-env -- development db:seed-courses` (or the deliberately selected environment) and `npm run with-env -- development check:course-inventory`. Existing first-publication behavior and admin review remain in force. Reruns do not overwrite editorial changes. For an environment where all earlier batches are already installed, the exported seed function can install just this batch using that environment's configuration.

Learner routes after installation: `/courses/python-foundations`, `/learn/python-foundations/python-control-flow-loops`, and `/projects/python-workshop-cli-v2`. Review remains at `/admin/learning-reviews`. No new migration or package dependency is required.
