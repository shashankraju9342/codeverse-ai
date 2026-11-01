# Codebase and feature audit — October 28–29, 2026

This audit covers the local Codeverse application, its automated tests, and the configured development/test environments. It does not certify unimplemented integrations or hosted production operation.

## Fixes

1. **Numerical quiz grading:** a mathematically valid answer at a decimal tolerance boundary could be rejected because subtraction rounded above the tolerance (`0.4 - 0.3 > 0.1`). Grading now permits operand-scaled floating-point rounding while keeping zero-tolerance questions exact. Two regression tests cover positive/negative boundaries, out-of-range answers, exact grading, and small magnitudes. The standalone unit-test command includes these tests.
2. **Prisma connection fallback:** an explicitly empty `MIGRATION_DATABASE_URL` prevented fallback to `DATABASE_URL`. This broke Prisma commands through the isolated test environment runner. Empty migration settings now fall back to the application URL, consistent with environment validation. The fallback was verified directly. The isolated application's role correctly remains unable to read Prisma's migration-history table; that requires migration credentials.
3. **Dependency advisories:** updated the lockfile from Zod 4.6.5 to 4.6.7, Undici 7.30.0 to 7.30.1, and fast-uri 3.1.8 to 3.1.9. Preserved the existing cross-platform optional dependency entries. Installed dependency metadata matches the updated lockfile, and the final full `npm audit --audit-level=high` reports **zero vulnerabilities**.

## Validation

| Check | Result |
| --- | --- |
| ESLint | Passed |
| TypeScript | Passed |
| Full unit/component/database suite after dependency patches | **73 tests passed in 16 files** |
| Production build (`npm run build`) | Passed, including Prisma generation and local IDE assets |
| Changed-file formatting and Git whitespace checks | Passed |
| Authored Python/Java examples | **10 examples passed** |
| Development and local staging migration status | Both up to date; five migrations each |
| Registered Kage source and asset verification | Eight source files and 14 binary assets verified |
| Full browser suite | Initial run: 35 passed, one course journey failed, one LAN test skipped; targeted final acceptance recorded below |

The browser page audit checked **49 page views at both 1440px and 390px widths**, including HTTP status, expected navigation, headings, browser errors, and horizontal overflow. Additional interactive tests cover exam attempts/results, course exercises, project review, and playground controls.

## Feature coverage

| Feature | Evidence / scope |
| --- | --- |
| Accounts and onboarding | Registration, local email verification/resend, sign-in/out, recovery, single-use links, session revocation, role checks, origin rejection |
| Learning | Enrollment, lesson completion, quizzes, saved notes/bookmarks, progress persistence, required exercises and certificate eligibility |
| GATE practice | MCQ/MSQ/NAT scoring, filters, adaptive selection, bookmarks, mistake reflections, revision and study planning |
| Timed exams | Save/resume after browser closure, review flags, zero/signed numerical answers, deadlines, worker expiration, failed-save retry, stale-tab rejection, repeated submission and analytics |
| Projects and administration | Draft/resume/withdrawal, import validation, question editing and verification, test creation, private/privileged access enforcement |
| Playground | JavaScript and SQLite runtimes, input/output, syntax/runtime errors, resource limits, cancellation, owned project saving/copying/deletion/download, sandboxed web preview and exercise submission |
| Profiles and preferences | Saved settings, privacy, tutor fallback/history, notifications and study-task persistence |
| Personal data | Export, password-confirmed deletion, ownership, origin and session checks |
| Responsive pages | Public, learner and admin views, mobile navigation and 65-question exam palette |

## Final browser acceptance

The Python course journey initially received HTTP 409 during lesson completion while a separate database test suite was running against the same isolated database. That run is retained as a failure rather than hidden by retries. The course journeys and admin/recovery tests are being rerun sequentially against the patched dependencies; final results will be added before delivery.

## Boundaries and remaining work

- **Live AI and Google OAuth:** credentials are absent in the inspected local configurations. The labeled tutor fallback and conversation storage were tested; live AI and Google sign-in were not.
- **Live email delivery:** this audit uses the private local test mailbox. It does not revalidate external inbox delivery or sender-domain setup.
- **Payments, uploads and remote compilers:** payment/storage adapters and remote Python/Java/C/C++ execution remain intentionally unavailable. Browser JavaScript, SQLite and HTML/CSS/JS preview were tested. Running authored Python/Java examples on this workstation is separate from providing a learner-facing compiler service.
- **Curriculum:** published introductory material and staged modules do not constitute a complete beginner-to-advanced catalog or comprehensive official GATE question bank.
- **LAN/physical devices:** the LAN browser test skips without an explicitly configured network origin. Phone-size Chrome checks are not physical-phone or cross-browser certification.
- **Hosted operations:** deployment, load/capacity, external monitoring, backup scheduling and hosted worker supervision were not revalidated in this pass.
- **Non-failing warning:** database tests emit a `pg` warning about overlapping queries on one client ahead of pg 9. All final database assertions pass on the installed pg 8 release; a pg 9 upgrade requires separate compatibility validation.

Tests that write data used the isolated restored PostgreSQL database and synthetic accounts. No production data reset or schema migration was performed. Local evidence is retained under `.local/browser-batches/`, `.local/page-audit/`, and `.local/screenshots/`; these directories remain Git-ignored and may contain private test artifacts.
