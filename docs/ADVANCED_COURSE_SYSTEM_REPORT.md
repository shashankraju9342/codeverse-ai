# CODEVERSE AI — ADVANCED COURSE SYSTEM REPORT

This is a phased delivery, not completion of the entire catalog. The reference Python module and a second Java module implement the reusable learning workflow. No course is represented as a completed beginner-to-advanced course.

## Architecture and implementation

The existing Next.js App Router, React, Better Auth, Prisma and native PostgreSQL architecture is retained. The eight original courses, lesson identifiers, learner records and existing certificates remain intact. GATE continues to use its separate examination engine.

The additive migration 202610140001_course_learning extends Course, Module, Lesson, Enrollment, QuizQuestion, Project, ProjectSubmission and Certificate. Only CourseExercise and ExerciseSubmission are new tables. New fields describe curriculum version/readiness, staged roadmaps, publishing status, objectives, completion criteria, typed assessment keys, project briefs, feedback and recent activity. Foreign keys and an exercise request uniqueness constraint protect persistence.

Implemented learning features:

- Published-only lesson navigation, objectives, original explanations, worked code with copy buttons, resources and previous/next navigation.
- Enrollment, last-visited lesson, required exercise results, quiz attempts and reviewed project submissions persist in PostgreSQL.
- Multiple choice, exact-set multiple selection, true/false, output, debugging, short response and numeric formats use server-side scoring. These course quizzes have no negative/partial marking, equally weighted seeded questions and a 75% pass threshold.
- Exercise drafts/submissions are append-only. Request IDs deduplicate retries; conflicting reuse is rejected. Short expression checks tolerate whitespace differences while preserving token boundaries; they do not evaluate arbitrary program behavior.
- Public learning responses explicitly select safe fields. Answer keys, accepted responses and reference solutions are omitted before assessment. A passed exercise unlocks its reference through an authenticated endpoint.
- Code tasks enter a human-review queue. Reviewers provide feedback; students cannot approve their own work.
- Linked projects require enrollment, milestone evidence, a repository URL and an explanation. Reviewer approval is required before a project contributes to completion.
- Rule-based recommendations identify topics whose latest checked exercise needs revision. This is not an AI mastery model.
- Module completion requires lessons, required exercise passes, quiz passes and approved linked projects. Course completion also requires a complete curriculum with no unpublished content. PARTIAL courses cannot earn new full-course certificates.
- Existing certificates retain their original curriculum version. Certificate/verification pages clarify that later expansions are not included.
- Administrators move modules through Draft, Review, Published and Needs revision. Publication checks objectives, lesson structure, practice, resources, explained quizzes, projects and duplicate paragraphs. Article/quiz edits in versioned courses require review again.

Structural checks support editorial review; word count does not prove teaching quality. New rich metadata, exercises and project briefs currently use source-controlled batches. A comprehensive visual authoring interface for those fields remains future work.

## Actual content counts

| Measure | Count | Interpretation |
|---|---:|---|
| Published course records | 9 | Available entries, including introductory samplers and partial courses |
| Draft course records | 2 | C and C++; roadmap only, no placeholder lesson rows |
| Complete beginner-to-advanced courses | 0 | No outline counts as a completed course |
| New substantive article lessons | 8 | Python 5; Java 3 |
| Retained introductory article lessons | 24 | Short legacy material, not relabeled comprehensive |
| Empty/placeholder lesson bodies | 0 | Outlines are separate roadmap metadata |
| New exercises | 16 | 14 response checks; 2 optional code tasks requiring human review |
| New module quizzes | 2 | Python 12 questions; Java 8 questions |
| Total quizzes | 10 | Includes 8 retained introductory quizzes |
| New linked course projects | 2 | Submission, review and completion gates |
| Total project records | 5 | Includes 3 retained standalone projects |
| Flagship roadmaps | 6 | Beginner, intermediate, advanced, final project, final assessment |

Python lessons cover assignment, numeric representations/arithmetic, strings/conversion, collections/aliasing and boolean logic/debugging. Its project is a workshop booking receipt.

Java lessons cover toolchain/values/types, numeric promotion/overflow and conditions/String comparisons/debugging. Its project is a student workshop eligibility checker.

Each module includes outcomes, prerequisites, original theory, worked examples, practice, mistakes, debugging, interview-style reasoning, quiz explanations and project requirements/testing/rubric. The exercise batch is beginner/easy; medium/hard banks and advanced assessments remain pending.

Roadmaps cover Python, Java, C, C++, DSA and full-stack web development. The catalog category plan retains the requested language, web, CS, AI/data, cloud/DevOps, security and career areas. Roadmaps are plans, not teaching content.

## Code execution

Arbitrary Python/Java/C/C++/TypeScript execution is disabled. Editors save work; response checks report only response correctness; code submissions explicitly say they were not executed. No hidden execution tests or fabricated stdout are returned.

The course-example checker executes only ten allowlisted repository-authored examples using the local Python/JDK installations. It is not exposed as a learner API and never reads student submissions. All ten documented outputs were verified.

The separate browser HTML playground is preserved. A production language runner still needs independently enforced CPU, memory, time, process, filesystem, network and output limits before Run can be enabled.

## Database and recovery

- Development was encrypted-backed-up before the additive migration.
- All four migrations applied to both local native PostgreSQL 17.11 databases.
- Runtime roles cannot create tables or read migration history.
- Baseline-to-current migration rehearsal preserved its existing user and saved GATE answer.
- Staging backup 1791811108043-1137c1e9-fd18-4ccf-ae80-9b3a09f44156.dump.enc is nonempty (179530 bytes).
- Restore into codeverse_restore_1791811123582_0432fb succeeded; all 48 table counts/checksums matched.
- Tests use that isolated database, synthetic accounts and local test email. No production deployment, remote push or real account deletion occurred.

## Verification

| Command | Result |
|---|---|
| npm run with-env -- development db:migrate | Passed: fourth additive migration |
| npm run db:generate | Passed |
| npm run with-env -- staging db:migrate | Passed |
| npm run with-env -- development db:seed-courses | Passed: both batches validated |
| npm run with-env -- staging db:seed-courses | Passed |
| npm run with-env -- development check:database | Passed: four migrations and restricted runtime role |
| npm run with-env -- staging check:database | Passed |
| npm run with-env -- development check:migrations | Passed: disposable baseline upgrade |
| npm run backup -- staging create | Passed after starting Docker Desktop |
| npm run backup -- staging restore-check 1791811108043-1137c1e9-fd18-4ccf-ae80-9b3a09f44156.dump.enc | Passed: 48 matching tables |
| npm run check:course-examples | Passed: six Python and four compiled Java examples, including project guides |
| npm run day3 -- test | Passed: 66 tests in 14 files on the final restored curriculum |
| npm run day3 -- test:e2e:bounded courses | Passed: two final browser journeys, including project guides and mobile review/project layouts |
| npm run day3 -- test:e2e:bounded day3-browser day2-browser admin-recovery learner-journey gate page-workflows public-pages learner-pages admin-pages preferences lan-requires-separate-origin | Passed: 25 checks; separate LAN test skipped because no LAN origin was configured |
| npm run lint | Passed |
| npm run typecheck | Passed |
| npm run with-env -- staging check:persistence prepare | Passed: synthetic course/GATE checkpoint prepared |
| npm run with-env -- staging check:persistence verify | Passed after PostgreSQL and backend restart: exact persisted record comparison, login/session, idempotent retries, course/dashboard/results, anonymous and foreign-origin rejection |
| npm run build | Passed: optimized production compilation, TypeScript and page generation |
| npm run with-env -- staging build | Passed: optimized production compilation, TypeScript and page generation |
| npm run with-env -- staging start:staging | Passed: production server started on loopback port 3001 |

The first full test run passed all assertions but failed teardown because a synthetic certificate referenced its course. Cleanup now deletes the disposable user before its disposable course; the next full run passed. Three reserved-variable lint errors were corrected. Java compilation initially timed out in the restricted process environment; approved execution of the authored examples passed. An approval usage-limit interruption and stopped Docker daemon delayed backup verification; the successful retry is recorded above.

The pg adapter emits a query-queue deprecation warning under concurrent transaction tests. No assertions are disabled; future pg major upgrades require checking Prisma adapter compatibility.

Final restart acceptance completed on October 13, 2026. Docker Desktop initially failed because Windows could not access stale runtime sockets. With Docker stopped, the two affected runtime-only directories were preserved under timestamped names so Docker could recreate them. Database volumes and settings were unchanged. Both PostgreSQL containers became healthy, the staging production server passed the prepared persistence checkpoint, and the development server/expiration worker were restored afterward. The staging validation server was then stopped. No Docker factory reset or database reset was performed.

Current automated totals are 66 unit/integration tests and 27 browser checks passed, with one separate LAN-origin test skipped. Physical mobile-device verification remains pending; mobile viewport layouts were checked. Both ordinary and staging production builds passed.

## Important files

- Schema/migration: prisma/schema.prisma and prisma/migrations/202610140001_course_learning/migration.sql.
- Content: prisma/curriculum/ and prisma/seed-courses.ts.
- Services: server/course-progress.ts, course-exercises.ts, course-quality.ts, learning.ts, content.ts, account-data.ts and lib/course-assessment.ts.
- APIs: app/api/learning/[courseId]/route.ts and app/api/actions/[action]/route.ts.
- Learner UI: course detail/roadmap, lessons, projects, my-learning, dashboard, typed quiz player, exercise player and code-copy component.
- Review UI: admin/learning-reviews, module publication controls and typed assessment editor.
- Checks: tests/course-learning.test.ts, tests/e2e/courses.spec.ts, example/inventory scripts, migration and persistence checks.

## Next prioritized batches

1. Python control flow, functions, exceptions and tests; Java control flow, methods and classes. Build on the two supplied project-start guides before expecting independent larger projects.
2. C toolchain/scalar types/defined arithmetic; C++ types, ownership/RAII and standard-library basics. Verify authored examples with appropriate compilers.
3. DSA invariants, arrays, searching and complexity; full-stack semantic forms, responsive layout and browser state, then APIs/data/auth.
4. Complete beginner stages, then intermediate and advanced modules for all six flagships. Add medium/hard practice, reviewed capstones and final assessments before marking any full course COMPLETE.
5. DBMS/OS/networks/software engineering and ML/AI/data science; then cloud/DevOps/security/mobile/system-design/career batches.
6. Expand the visual content editor and formal curriculum revision workflow. Keep published assessment versions stable so historical results remain interpretable.
7. Provision an isolated language execution service, add genuinely hidden evaluation tests, then enable languages individually.

Continue tracking every batch in COURSE_EXPANSION_CHECKLIST.md. The two implemented modules establish the framework for continued work; they are not the final catalog target.



