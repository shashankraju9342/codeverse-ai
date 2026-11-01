# CodeVerse AI integration and Antigravity review

Reviewed 30 October 2026. This extends the existing Next.js 16 / React 19 / Prisma 7 / PostgreSQL / Better Auth / CodeMirror application. The existing editor, course authorization, project saves, execution adapters and tutor remain in place.

## Review outcome

Kept the expanded notebook studio, Gemini SDK adapter, DOCX uploads, source renaming, notebook duplication, browser read-aloud, study modes and dashboard links. Most application files were already untracked, so Git cannot reliably attribute each change to Antigravity. This review assesses the resulting code, not authorship.

Corrected these issues:

| Finding | Resolution |
| --- | --- |
| Enterprise credentials alone produced a false “Connected” label | Enterprise remains Not Connected: no official adapter is implemented. Provider configuration is distinguished from a verified connection. |
| Gemini was advertised when requests actually used the compatible endpoint; an obsolete default model was assumed | Explicit provider selection, separate Gemini model setting, matching execution and saved attribution; no assumed model. |
| Gemini requests had no request timeout or output-token cap | Combined cancellation signal, 45-second timeout, 5,000-token cap, output-size and truncated-response checks, generic provider errors. |
| Independent audio dialogue bypassed citation validation | Read-aloud derives verbatim from cited answer blocks. Invalid separate scripts are rejected; the UI ignores old uncited scripts. |
| DOCX ZIP inflation could expand without a limit | Bounded archive reads, compression/encryption checks, 1 MB expanded XML cap, 200,000-character text cap, entity rejection. |
| Private generated code was placed in query strings | URLs carry resource references; the server checks notebook ownership and loads the example. |
| Duplication copied pending processing jobs into permanently pending sources | Duplication requires completed processing and creates independent source IDs. |
| Summary generation selected a nonexistent notes tab; saved resources reused flashcard/quiz state | Correct tab selection and state reset when changing resources. |
| The redesign removed notebook rename controls | Restored notebook title/folder settings. |
| Source search could display an unrelated saved answer | Search clears the active resource instead of falling back to the newest answer. |
| Audio “Pause” actually stopped playback; exported notes lost citations | Honest Stop controls; Markdown exports include source titles, locations and quotes. |
| Mobile columns overflowed; narrow desktop panels overlapped; flashcards lacked keyboard controls | Responsive two/single-column layouts, wrapping controls, semantic flashcard buttons. |
| JSX lint errors and unused imports | Corrected and checked. |

## Implemented features

### Coding assistant

- Official Cursor Cloud Agents API adapter, server credentials only. No alternate model is labelled Cursor.
- Generate, explain, fix, refactor, optimize, test, document and review actions using the submitted playground files, selected text and diagnostics.
- Resizable assistant panel, streamed progress, cancellation and persisted run history.
- Reviewable before/after proposals with explicit Accept, Reject and Undo. Stale proposals cannot overwrite later edits; accepting does not silently save a project.
- Eight-file / 180 KB workspace limit, bounded streams, per-user request limits, no repository or environment injection, no automatic PR creation.
- Remote stop/delete cleanup and maintenance retry for persisted remote agent IDs.

### Independent study notebook

- Private notebook creation, settings, folders, search, duplication and deletion.
- PDF, DOCX, UTF-8 TXT/Markdown, VTT/SRT transcripts and pasted text. Optional provenance URL is metadata, not fetched content.
- Processing/error states, upload progress, source selection, source rename/delete and passage inspection.
- Local lexical source search without a paid provider. Generation uses either the official `@google/genai` SDK or the existing compatible HTTP provider.
- Beginner, intermediate, advanced and exam-prep explanations; summaries, detailed notes, revision sheets, glossaries, guides, comparisons, plans, formula sheets, FAQs, flashcards and practice quizzes.
- Source/chunk identities and verbatim quotations validated before saving. Interactive flashcards, quiz explanations, saved resources and Markdown exports.
- Browser speech playback of cited summaries with Stop and speed selection; no claim of official NotebookLM audio.
- Course/lesson imports check publication and enrollment. Access is checked again after enrollment changes. Dashboard/navigation/GATE links lead into notebook workflows. Practice is labelled as AI-generated rather than authentic previous-year material.
- Account exports include notebook and coding-assistant data. Notebook/account deletions cascade; removing a source also removes the notebook's derived resources containing quotations.

## Files

Main additions and integration changes (repository-relative paths):

| Area | Files |
| --- | --- |
| Data | `prisma/schema.prisma`, `prisma/migrations/202610290001_ai_workspace/migration.sql` |
| Contracts and retrieval | `lib/ai-workspace.ts` |
| Providers and ingestion | `services/cursor.ts`, `services/study-provider.ts`, `services/documents.ts`, `services/pdf-extract.mjs` |
| Server workflows | `server/coding-assistant.ts`, `server/notebooks.ts`, `server/ai-http.ts`, `server/ai-maintenance.ts`, `server/account-data.ts` |
| Coding UI | `features/ide/assistant-panel.tsx`, `features/ide/code-editor.tsx`, `features/learning/playground.tsx` |
| Notebook UI | `features/notebooks/notebook-workspace.tsx`, `app/(platform)/notebooks/page.tsx`, `app/(platform)/notebooks/[id]/page.tsx`, `app/globals.css` |
| Product entry points | `components/app-shell.tsx`, `app/(platform)/dashboard/page.tsx`, `app/(platform)/courses/[slug]/page.tsx`, `app/(platform)/learn/[courseSlug]/[lessonId]/page.tsx`, `app/(platform)/gate/page.tsx`, `app/(platform)/gate/subjects/[slug]/page.tsx`, `app/(platform)/gate/revision/page.tsx`, `app/(platform)/practice/page.tsx` |
| APIs | Routes listed below under `app/api/` |
| Operations | `.env.example`, `next.config.ts`, `package.json`, `package-lock.json`, `scripts/check-ai.ts`, `scripts/ai-maintenance.ts` |
| Verification | `tests/ai-workspace.test.ts`, `tests/notebooks.integration.test.ts`, `tests/e2e/ai-workspace.spec.ts` |
| Documentation | `docs/AI_INTEGRATION_PLAN.md`, this report |

Dependencies added across the implementation: `pdfjs-dist` for bounded PDF extraction and `@google/genai` for the official Gemini adapter. No unofficial NotebookLM wrapper or additional production database was introduced. PGlite is an existing development dependency used only for isolated verification.

## Database migration

`202610290001_ai_workspace` adds `StudyNotebook`, `StudySource`, `StudyResource` and `CodingAssistantRun`, indexes and cascading ownership relations. It does not drop or rewrite existing application tables. No additional migration was needed for the reviewed Gemini, DOCX or UI changes.

All migrations were applied to a newly created isolated PGlite fixture on port 5436. The user's configured PostgreSQL service on port 5440 was unavailable; the user's database was not migrated, reset or seeded. Apply the additive migration to the intended running database before opening the new dashboard/notebook features.

## API endpoints

All routes use authenticated users, private response caching, bounded bodies, per-user rate limits and trusted-origin checks for mutations.

| Endpoint | Methods and purpose |
| --- | --- |
| `/api/playground/assistant` | GET configuration/history; POST streamed run; DELETE cancellation |
| `/api/notebooks` | GET notebooks/provider state; POST create |
| `/api/notebooks/[id]` | GET private details; PATCH title/folder; DELETE notebook |
| `/api/notebooks/[id]/sources` | POST upload; PATCH source title; DELETE source and derived resources |
| `/api/notebooks/[id]/study` | POST source search or grounded generation |
| `/api/notebooks/[id]/resources` | DELETE saved study resource |
| `/api/notebooks/[id]/duplicate` | POST copy completed sources into a new owned notebook |

`/practice?notebook=…&resource=…&block=…&example=…` loads a saved code example after server authorization. No source code is included in the URL.

## Provider status, credentials and costs

Cursor uses the supported Cloud Agents API, not `@cursor/sdk`. Obtain a server API key and enable appropriate cloud/no-repository access through the [official Cursor API setup](https://cursor.com/docs/cloud-agent/api/endpoints). Live account access, model availability and billing were not verified. Cloud-agent/model usage can incur charges; app quotas are not a monetary spending cap. Configure account-level spending controls.

The notebook is independent CodeVerse functionality. [Google's Enterprise notebook API](https://docs.cloud.google.com/gemini/enterprise/notebooklm-enterprise/docs/api-notebooks) requires an Enterprise setup and licenses. No Enterprise synchronization, official audio generation, consumer scraping or private API integration is implemented. A Gemini key does not enable NotebookLM Enterprise.

For Gemini, create an authorized key in [Google AI Studio](https://ai.google.dev/gemini-api/docs/api-key) and choose a model available to that project. Model usage and project quotas depend on the selected service/tier. For a compatible provider, obtain its server API key, model ID and base URL from that provider. Existing tutor configuration continues using the compatible provider settings.

| Variable | Purpose |
| --- | --- |
| `CURSOR_API_KEY` | Server Cursor credential |
| `CURSOR_CLOUD_ENABLED=true` | Explicitly enable billable cloud requests |
| `CURSOR_MODEL` | Optional available Cursor model ID |
| `STUDY_AI_PROVIDER` | `gemini` or `openai-compatible`; blank selects Gemini when its key exists, otherwise compatible |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Both required for Gemini generation |
| `AI_API_KEY`, `AI_MODEL` | Both required for compatible generation and existing tutor |
| `AI_BASE_URL` | Compatible API base, defaults to `https://api.openai.com/v1`; HTTPS required except loopback |
| Existing `DATABASE_URL`, migration URL, auth/app-origin settings | Keep the existing environment setup |

Keys stay in ignored environment files/server deployment secrets, never browser variables. Neither provider was configured for live calls during verification; generated test responses were explicitly mocked fixtures. Search/upload/organization work independently of model credentials. Browser read-aloud depends on system/browser voice availability; some voices use an online speech service. No paid speech API or downloadable audio service was added.

Hosting, PostgreSQL storage/backups and any future Enterprise licensing are separate infrastructure costs. No subscriptions or paid requests were purchased during this work.

## Run locally

Use the existing environment and database startup instructions in the project README. Do not overwrite existing `.env` files or reset/seed an existing database.

```powershell
npm install
npm run db:generate
# After starting the intended database and confirming the migration connection:
npm run db:migrate
npm run dev
# Separate supervised process for remote-agent cleanup and interrupted processing:
node --import tsx scripts/ai-maintenance.ts
```

For one maintenance sweep use `node --import tsx scripts/ai-maintenance.ts --once`. The worker retries known remote IDs, marks interrupted sources and retains coding history for 90 days. Run it with the same server credentials/database as the application.

Isolated verification, without changing existing data:

```powershell
# Terminal 1: keep the fresh test database running (port 5436).
node --import tsx scripts/check-ai.ts embedded

# Terminal 2:
node --import tsx scripts/check-ai.ts unit
node --import tsx scripts/check-ai.ts integration
node --import tsx scripts/check-ai.ts serve

# Terminal 3, after the test app is ready on port 3003:
node --import tsx scripts/check-ai.ts e2e
```

Each `embedded` launch creates a new ignored directory under `.local/` and writes `.local/ai-test.env`. Stop an existing fixture before starting another. The test harness disables live provider credentials. Browser tests use installed Chrome. Do not run the dev server and production build against the same `.next` directory concurrently.

## Verification results

- 42 tests passed across learning, GATE, course assessments, answer inputs, environment checks and AI workspace unit tests.
- 9 isolated database integration tests passed: ownership/enrollment, quotas, source lifecycle, export/deletion, duplication/rename, private examples, validated resources, cancellation races and remote cleanup.
- 4 Chrome end-to-end tests passed: notebook creation/upload/search/rename/delete and mobile layout; coding proposals/reject/accept/undo/stale edits; flashcards/quizzes; cited read-aloud and private code navigation.
- TypeScript `tsc --noEmit` passed.
- Full-repository `npm run lint` passed with no warnings.
- Production `npm run build` passed, including Prisma generation, IDE assets, TypeScript and all route compilation. The source-upload build trace includes the PDF child parser and PDF.js package.
- Desktop and 390px mobile notebook screenshots were inspected. The initial mobile overflow failure was fixed and all browser tests were rerun successfully.

## Remaining limits

- Real provider authentication, account entitlement, output quality and usage billing still need a credentialed smoke test. Fixture success is not proof of a live connection.
- Native PostgreSQL deployment of the new migration remains outstanding. PGlite validates transactional workflows but does not replace verification against the deployment database/version.
- Retrieval is bounded lexical matching of up to 12 chunks, not embeddings or whole-document reasoning. Exact source identity and quotation checks prevent invented citation references; they cannot prove every model inference is semantically supported. Users should inspect cited passages.
- PDF extraction is text-only, capped at 2 MB / 80 pages, 15 seconds and a 128 MB JS heap. Scanned documents need OCR elsewhere. DOCX extracts main-document text, not images, headers, embedded objects or full Word layout. Original binary files are discarded; private extracted chunks are stored in PostgreSQL.
- Web pages/YouTube content must be supplied as authorized pasted text or transcript files. There is no URL fetcher, authenticated scraping or transcription service.
- Notebook limits: 30 per user, 20 sources per notebook, 100 resources per notebook, latest 50 resources returned. Source removal deliberately deletes all derived resources in that notebook. Duplicates copy sources, not generated history. No sharing/collaboration or background ingestion queue.
- App quotas: 90 AI HTTP requests/minute/user and 30 generation attempts/day/module/user. Provider failures may count as attempts. Notebook generation is a bounded request rather than token streaming.
- Cursor assistance sees only submitted playground files. It does not edit repository files, add arbitrary new files, run tests locally or provision missing language execution services. Existing execution-adapter availability is unchanged.
- Remote cleanup depends on persisted agent IDs and a running maintenance worker. A provider create timeout/crash before an ID is recorded may need manual account inspection. Revoked credentials can prevent cleanup; inspect the provider account after failures.
- No deployment was published, no existing database was reset, and no Git commit was created. Existing uncommitted work remains available for review.
