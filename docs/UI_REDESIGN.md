# CodeVerse AI arcade redesign

## Reference inspection
Live reference inspected in the browser on 2026-11-01: homepage, desktop navigation, course link, pricing link, sign-in, and phone viewport. The homepage uses Jersey 10 (Google Fonts, SIL OFL), near-black #09090b, zinc surfaces, white text, yellow buttons with a 2px gold offset shadow, and pixel art. The course, dashboard and pricing destinations require sign-in; the supplied dashboard screenshot supplies its layout reference. No protected reference content was inferred.

## Implementation plan
1. Establish self-hosted licensed pixel font, dark/yellow design tokens, readable body/code type, and reusable interactive states.
2. Replace the sculpture homepage with an original pixel-art hero; rebuild public and app navigation around the reference's horizontal header, with accessible mobile navigation and all current destinations.
3. Recompose dashboard around enrolled courses, recommendations and a profile/statistics side column, using current database values and original pixel art.
4. Extend shared cards, forms, buttons, tabs, dialogs, tables, loading/empty states and visualizations across auth, courses, lessons, playground/AI, notebooks, GATE, settings/profile, admin and policy screens. Preserve handlers, routes and data contracts.
5. Verify actual local pages at desktop/tablet/mobile widths, core navigation/auth/learning/code flows, and run lint/typecheck/relevant tests/build. Retain screenshot artifacts and document any unavailable services.

## Existing user-facing route inventory
- `/forgot-password`
- `/reset-password`
- `/sign-in`
- `/sign-up`
- `/verify-email`
- `/achievements`
- `/admin/courses/[id]`
- `/admin/courses`
- `/admin/gate/[id]`
- `/admin/gate`
- `/admin/learning-reviews`
- `/admin`
- `/admin/users`
- `/ai-tutor`
- `/certificates`
- `/courses/[slug]`
- `/courses`
- `/courses/roadmap`
- `/dashboard`
- `/gate/analytics`
- `/gate/bookmarks`
- `/gate/daily-challenge`
- `/gate/mistakes`
- `/gate/mock-tests/[id]`
- `/gate/mock-tests`
- `/gate`
- `/gate/pyq`
- `/gate/results/[id]`
- `/gate/revision`
- `/gate/smart-practice`
- `/gate/study-plan`
- `/gate/subjects/[slug]`
- `/leaderboard`
- `/learn/[courseSlug]/[lessonId]`
- `/learning-paths`
- `/my-learning`
- `/notebooks/[id]`
- `/notebooks`
- `/notifications`
- `/onboarding`
- `/practice`
- `/profile/[id]`
- `/projects/[slug]`
- `/projects`
- `/settings`
- `/[page]`
- `/certificate/[id]`
- `/`
- `/preview/kage`
- `/verify/[id]`

The dynamic public page route includes about, pricing, privacy, terms, cookie-policy, and contact. Certificate/verification routes keep their existing access policies. The existing /preview/kage page remains an isolated retained visual preview; its host page receives the global theme while its intentional scene and controls remain functional.

## Preservation
Existing uncommitted app/layout.tsx browser-extension error listener must be retained. No database schema, credentials, account records, authentication contracts or external API changes are planned. Pixel illustrations are original repository-native SVGs; fonts and license are self-hosted in public/fonts/jersey-10.

## Implemented design coverage
- Shared `app/arcade.css` and global tokens theme every route above: navigation, cards, forms, tables, tabs, dialogs, alerts, loading, empty and error states; long learning material, admin forms and code retain readable typography.
- Homepage, horizontal public/workspace headers, original CodeVerse terminal branding, mobile navigation, footer, course covers, dashboard enrollment/recommendations/profile layout and shared empty states were rebuilt around the observed reference.
- Playground/editor palettes, charts, timed-assessment review indicators and notebook tabs/answer typography extend the same system. Existing routes, database queries, content, authorization and event handlers remain connected.
- While checking paste-notes, a custom source title was found to remove the required file extension. The upload now preserves the extension; successful indexing, document search and a live source-grounded answer were verified afterward.

## Verification — 2026-11-01
- `npm run lint`: passed.
- `npm run typecheck`: passed.
- Relevant existing Vitest suites: 81 tests passed across 12 files (learning, GATE, course assessments, input, execution, actions, AI workspace, notebook question/answer flow, document answer, study-answer contract and source summaries). The Java process check timed out inside the restricted process sandbox; the isolated execution suite and combined regression suite passed outside it using a repository-local temporary directory.
- Production `npm run build`: passed, including worker/WASM assets, Prisma generation, Next compilation, TypeScript and route generation.
- Actual browser checks at 1440px desktop, 768px tablet and 390px phone included homepage, dashboard, courses/paths/projects, settings, lessons, playground, notebooks and GATE. Administration overview, course library/editor, question bank/editor, users and learning reviews were also inspected using the existing local demo administrator. Admin records and permissions were not edited. Wide tables scroll within their own panels.
- Working interactions: normal sign-in/sign-out; mobile navigation; course enrollment and resume; lesson completion and private note saving; JavaScript language selection/execution (`Hello, Pixel!`), editor light/dark selection and project saving; pasted source indexing; separate document search and live Gemini answer; GATE practice scoring and timed-assessment save/next.
- No browser console errors were recorded in the tested learning, editor, notebook and administration flows. A long GATE notebook link was corrected to wrap on narrow viewports.
- The separate AI tutor currently identifies itself as a predefined development study guide. Its existing prompt/reply flow was verified. Cursor Cloud Agents displayed **Not Connected**, so live Cursor generation/debugging was not exercised. The notebook Gemini integration did return a live answer using synthetic notes.
- Authenticated reference pages required sign-in; the user-provided dashboard screenshot guided their layout. Full automated browser suites and live external services beyond the notebook provider were not claimed as tested.

## Screenshot artifacts
Actual rendered application captures are retained in:

`C:/Users/shash/.codex/visualizations/2026/10/31/01a192fa-9683-7fc2-84d6-609914336bf8/redesign/`

They include desktop/mobile homepage and dashboard, desktop sign-in and lesson, desktop/mobile playground and notebook, desktop/mobile GATE, tablet assessment and desktop/mobile administration. Captures use disposable synthetic learner data. The learner fixture and its related test work are removed after verification; screenshots remain as evidence.

Final cleanup confirmed removal of the one disposable learner fixture and its cascading test records. The temporary production preview was stopped after verification. Environment files and existing user records were retained.
