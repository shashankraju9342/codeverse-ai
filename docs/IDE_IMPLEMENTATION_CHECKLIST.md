# Course-first IDE delivery

Audit: the original playground is a textarea with HTML/CSS/browser JavaScript in an opaque-origin iframe. There is no compiler API, editor library, backend runner, stdin, cancellation or saved coding-project storage. The user confirmed no runner account exists.

Database evidence: nine published courses, two drafts. Published language metadata and lesson code fences identify Python, Java, JavaScript, HTML, CSS and SQL. Python has ten exercises; Java has six. TypeScript is used in a published project. C and C++ courses are drafts, with no lessons. Course.language means instructional language (English), so it must not be repurposed for programming language selection.

- [x] Audit actual database and existing execution architecture.
- [x] Registry linked to published skills, lesson code fences, exercise languages and project technologies.
- [x] Editor, bounded browser JavaScript/SQLite runtimes and preserved web preview.
- [x] Owned persistent projects, optimistic save conflicts, quotas and privacy export/deletion.
- [x] Authorized exercise starter loading and existing assessment/submission integration.
- [x] Unit/database/browser/security regression tests and build for the delivered local IDE slice (71 unit/integration checks; seven final staging IDE browser tests; both production builds). See the report for corrected initial failures and separate LAN/native-runner exclusions.
- [ ] Python and Java remote compiler service (blocked: dedicated runner account/infrastructure absent).
- [ ] C/C++ and TypeScript backend execution after published course priorities.
- [ ] Future languages only after a corresponding published course and verified runner.

Managed Judge0 and E2B documentation was reviewed. A provider name or ordinary local Docker container is not proof of hardened isolation. No student code will run in the application Node process, and no unverified backend adapter will be enabled. Browser execution is a distinct local learning mode and cannot award authoritative code-test credit. SQL practice uses SQLite, not the application's PostgreSQL dialect/database.
