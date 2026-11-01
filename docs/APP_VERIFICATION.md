# Application verification — October 10, 2026

This pass audits the current repository's public, learner, GATE and administrator interfaces. It does not turn the external-service and curriculum items in [FEATURE_STATUS.md](FEATURE_STATUS.md) into completed integrations.

## Corrections

- Project forms normalize empty saved URLs so drafts remain editable after a reload. Successful saves refresh the review badge. Saving a draft withdraws it from the review queue until it is submitted again.
- Lesson notes and quiz state are keyed to their lesson/quiz so client navigation does not reuse another lesson's local answers or notes.
- Course pagination rejects fractional/non-finite page numbers and clamps out-of-range pages. Difficulty sorting explicitly orders Beginner, Intermediate, Advanced while keeping pagination at the database level.
- Course enrollment finds the first available lesson even when the first module is empty. Dashboard lessons follow curriculum order, missing lessons have a safe destination, and empty courses show zero progress instead of NaN.
- Public course metadata excludes unpublished courses.
- Mobile Settings, Admin and study-plan links close the navigation drawer. Escape closes it as well, and hidden mobile navigation is excluded from keyboard focus.
- Local database startup checks port availability before opening data files, reads the configured data directory from `.env`, and reports startup failures without printing the bundled runtime source.

## Page coverage

The page audit visits 49 page views at 1440px and 390px widths, checks HTTP status, expected URL, headings, browser errors and horizontal overflow, and saves screenshots. Mock attempt and result pages are covered by the separate GATE browser journeys.

| Area | Views |
| --- | --- |
| Public and authentication | Home, About, Pricing, Contact, Privacy, Terms, Cookies, sign-in, sign-up, forgotten/reset password, courses, learning paths, projects, playground, leaderboard |
| Learner | Onboarding, dashboard, three My Learning tabs, course detail, lesson, project detail, achievements, certificates, certificate/verification, tutor, notifications, settings, public profile |
| GATE | Overview, subject, question bank, adaptive practice, daily challenge, mock list, analytics, mistakes, bookmarks, revision, study plan; attempt and result workflows in `gate.spec.ts` |
| Administration | Overview, users, course list/editor, question list/editor |

Screenshots are stored locally under `.local/page-audit/` and GATE workflow screenshots under `.local/screenshots/`. Synthetic page-audit users, certificates and course fixtures are removed after each test. These tests must only target a seeded development/test database.

## Environment and limits

The original `.local/postgres` and previous `.local/gate-final-1010` databases failed to restart after interrupted sessions. Both directories are preserved. The working `.env` now uses `.local/app-verification-1010`, which was migrated and seeded from the repository. Existing learner records in the older directories have **not** been recovered into this fresh database.

Production pages were smoke-tested after a successful build. Authentication and recovery journeys run in development mode, where verification/reset messages use the local mailbox. Production intentionally requires a real email provider and email verification. Live AI, OAuth, email, storage, payment and remote code execution remain subject to the configuration and implementation boundaries in the feature-status document.

## Final checks

- `npm test`: **30 passed**, across five domain/component/database test files.
- `npm run test:e2e`: **18 passed** in the full 19-test run. The admin test hit a cold-start sign-in timeout; its network trace showed successful authentication and dashboard responses. After synchronizing the test with the sign-in response, the targeted admin rerun **passed**. All 19 browser checks passed across those runs.
- `npm run lint`: passed after the final changes.
- `npm run typecheck`: passed; the final production build also completed TypeScript checking.
- `npm run build`: **passed**, including optimized compilation, page-data collection and static generation.
- Duplicate `db:local` startup: safely rejected before opening database files.

`npm run dev` now selects webpack by default for this workspace; production builds continue to use Turbopack. The application is restarted in development mode after verification so local account creation and password recovery retain their mailbox behavior.
