# Coding assistant and study notebooks

## Audit and decisions (2026-10-29)

The existing app uses Next.js 16 App Router, React 19, CodeMirror 6, Better Auth,
PostgreSQL with Prisma 7, Zod, Vitest and Playwright. The playground has bounded
browser-worker runtimes, saved multi-file projects, optimistic versions and course
exercise authorization. AI tutoring uses an OpenAI-compatible backend configured
with AI_API_KEY / AI_MODEL / AI_BASE_URL. Preserve these systems.

Existing worktree contains extensive uncommitted project files. Do not reset,
replace, seed or migrate the user's database as a shortcut for testing.

## Implementation sequence

1. Audit provider contracts and installed Next.js guides; record feasibility.
2. Add an authenticated Cursor Cloud Agents v1 adapter using no-repository cloud
   workspaces. Pass only the explicit playground snapshot. Never expose local
   filesystem, shell, repository credentials, or automatic patch application.
   Add selection context, progress/cancellation and guarded accept/reject/undo.
3. Add private notebooks, bounded document ingestion, source retrieval, validated
   citations, learning resources and interactive flashcards/quizzes. Reuse the
   configured AI provider, clearly labelled independently of NotebookLM.
4. Connect navigation, dashboard, enrolled courses/lessons and GATE study flows.
5. Verify ownership, quotas, invalid citations, stale patches, cancellation,
   unavailable providers and persistence with unit/integration/browser tests.
6. Run lint, TypeScript, production build and appropriate existing tests; document
   credentials, migration, costs, commands and remaining limitations.

## Official provider feasibility

- Cursor SDK: https://cursor.com/docs/sdk/typescript
- Supported alternative used here: https://cursor.com/docs/cloud-agent/api/endpoints
  Cloud Agents v1 supports isolated no-repository VMs, run streams and cancellation.
  No-repository access must be enabled on the Cursor account. A configured key is
  not evidence of a successful connection. Requests never specify a repository,
  shared environment, injected secrets or automatic PR creation.
- NotebookLM Enterprise notebook API:
  https://docs.cloud.google.com/gemini/enterprise/notebooklm-enterprise/docs/api-notebooks
- Sources: https://docs.cloud.google.com/gemini/enterprise/notebooklm-enterprise/docs/api-sources
- Audio: https://docs.cloud.google.com/gemini/enterprise/notebooklm-enterprise/docs/api-audio-overview
  Enterprise setup, licenses, OAuth bearer credentials, Google Cloud project and
  IAM permissions are required. These preview management/audio APIs are not an
  assumed general-purpose chat API. No Enterprise entitlement is established in
  this repository, so implement the independent notebook path. Official notebook
  synchronization and audio remain explicitly unavailable until an authorized
  provider deployment is implemented and verified.

## Deliberate first-slice boundaries

No arbitrary URL fetching or authenticated YouTube scraping. Authorized text and
transcript files can be uploaded with source provenance. PDF parsing, when
available, is text-only (no JavaScript evaluation, OCR or embedded file execution).
No additional database or unofficial NotebookLM wrapper.
