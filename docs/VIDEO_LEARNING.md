# Video Learning

Interactive video lessons are additive to the existing course system. Video playback, watch
progress, timestamped checkpoints and the coding split view reuse the current enrollment, quiz,
exercise, XP and completion paths. No existing course, enrollment, progress, certificate or API
data is replaced.

## Architecture

- `VideoAsset` stores provider metadata only. Video files are never uploaded to PostgreSQL or the
  app server.
- `LessonVideo` binds one active asset to one lesson (`lessonId` is unique) and holds the completion
  threshold and the video/checkpoint requirement flags.
- `VideoProgress` is unique per `(userId, lessonVideoId)`.
- `LessonCheckpoint` is unique per `(lessonVideoId, timestampSeconds)`.
- `CheckpointAttempt` is unique per `(userId, requestId)` so retries and duplicate submits are
  idempotent.
- `server/video-learning.ts` owns access checks, playback resolution, progress updates, attempt
  grading and the completion gate.
- `server/video-content.ts` owns admin validation and writes.
- `lib/video/providers.ts` normalizes references and enforces media-host rules.
- `lib/video/progress.ts` is the pure progress/anti-seek calculation.
- `server/video-cloudflare.ts` signs short-lived RS256 playback tokens with Node `crypto`.

Migration: `prisma/migrations/202611170001_video_learning/migration.sql` is additive. It only
creates the five new tables and indexes; it does not alter existing lesson, enrollment or progress
rows. Apply with the normal migration command and keep the encrypted development backup taken
before the change.

## Provider setup

### YouTube

Use the official IFrame API. The stored reference is the 11-character video ID; admin input may be a
`youtube.com/watch`, `youtu.be`, `shorts`, `embed` or `live` URL. Playback uses
`youtube-nocookie.com`, `enablejsapi=1` and the app origin. Native YouTube controls are used, so
YouTube-managed captions are available where the video provides them.

### Hosted video

Hosted references accept HTTPS URLs and development-only local HTTP URLs. The URL may point at an
MP4/WebM file or an HLS `.m3u8` manifest. Playback uses the native `<video>` element, with `hls.js`
only when the browser cannot play HLS natively. External origins must be listed exactly in
`VIDEO_HOST_ALLOWLIST`; paths, wildcards and credentials are rejected. Same-origin paths such as
`/media/lesson.mp4` resolve against `NEXT_PUBLIC_APP_URL`.

### Cloudflare Stream

Set all three server-only values together:

```dotenv
CLOUDFLARE_STREAM_CUSTOMER_CODE="customer-code-without-customer-prefix"
CLOUDFLARE_STREAM_SIGNING_KEY_ID="key-id"
CLOUDFLARE_STREAM_SIGNING_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----"
```

The signed token is scoped to one video UID, uses RS256, is valid for 3600 seconds by default and
is only created on the server. The private key may contain real newlines or escaped `\n` sequences.
If signing is missing or invalid, learners see an explicit unavailable message instead of a broken
player. Never commit the key or expose it through `NEXT_PUBLIC_*` variables.

## Environment and CSP

```dotenv
VIDEO_HOST_ALLOWLIST=""
VIDEO_DEFAULT_COMPLETION_PERCENT="90"
CLOUDFLARE_STREAM_CUSTOMER_CODE=""
CLOUDFLARE_STREAM_SIGNING_KEY_ID=""
CLOUDFLARE_STREAM_SIGNING_PRIVATE_KEY=""
```

`VIDEO_HOST_ALLOWLIST` is a comma-separated list of exact HTTPS origins. Startup validation rejects
malformed entries, credentials, paths and non-HTTPS origins outside development.
`VIDEO_DEFAULT_COMPLETION_PERCENT` must be a whole number from 1 to 100.

`next.config.ts` derives the CSP from the same allowlist and adds only what the selected providers
need: YouTube frames/script, Cloudflare Stream media/connections, allowlisted hosted media, and
local HTTP media in development. `object-src`, `base-uri`, `form-action` and `frame-ancestors`
remain locked down.

## Admin authoring

Open **Admin → Courses → course → lesson**. Every lesson has a "Lesson video" section:

1. Choose the provider and enter the normalized reference.
2. Save title, description, duration, thumbnail, completion threshold, required/visible flags and up
   to 12 caption tracks. Captions must use allowlisted HTTPS origins and unique language codes.
3. Preview the saved reference before publishing the lesson.
4. Add checkpoints at timestamps inside the video. Supported kinds are multiple choice, true/false,
   short answer, coding and knowledge check. Coding checkpoints link to a non-interactive exercise
   from the same lesson.
5. Remove a video by hiding it. Watch progress and attempts are retained. Replacing the reference
   with learner data present requires explicit confirmation and resets progress, checkpoints and
   attempts. Changing a checkpoint answer key with attempts present also requires confirmation.

All text is rendered as text, not HTML. Provider references, captions, timestamps, option counts,
answer keys and exercise ownership are validated again on the server.

## Learner experience

The player supports play/pause, seeking, 10-second skip, volume/mute, playback speed 0.5–2×,
fullscreen, captions where available, keyboard controls, a progress bar and resume at the saved
position. Previous/next lesson navigation remains part of the existing lesson page. Private,
deleted, invalid or unconfigured videos produce a readable error and a retry action instead of a
silent failure.

Progress is sent every ten seconds while playing, when playback starts, on pause and when the page
is hidden or left. The pause save credits the final playing segment before the video stopped; time
spent genuinely paused is not credited. Requests carry an event ID, so duplicate network retries do
not double-count. Playback position is resumed only when it is at least 5 seconds and not within the
final 10 seconds.

## Progress and completion

- A video is complete at the configured threshold (default 90%) **and** when the furthest watched
  position reached at least half of the video. Completion is recorded once and is not removed by
  replaying.
- Credited time is deliberately conservative. Each heartbeat can credit at most the wall-clock time
  that elapsed (scaled by playback rate, with a small tolerance), capped at 30 seconds. A seek to
  the end, a backward jump, a genuinely paused interval or a duplicate event earns no credit. The
  pause event reports the preceding playing segment so short clips still earn credit.
- `LessonProgress` remains the single source of lesson completion. Visiting or watching a video does
  not silently complete the lesson. The learner still presses **Mark complete**, and
  `finishLesson` calls `assertVideoRequirements` inside the same transaction.
- Lessons without a video binding keep their previous behavior. Existing completed lessons are
  grandfathered and are not re-gated.
- Quiz lessons keep quiz-driven completion; the video gate is still enforced when the quiz calls
  `finishLesson`.

## Checkpoints

A checkpoint pauses playback when the learner crosses its timestamp. It remains available in the
checkpoint list for review. Answer checkpoints grade on the server, show the explanation, record
every attempt and allow retry. Coding checkpoints do not duplicate grading: they require an existing
passed `ExerciseSubmission` for the linked exercise, then verification records the checkpoint
attempt. Required checkpoints gate lesson completion; optional checkpoints do not. Archiving a
checkpoint hides it and keeps old attempts.

Resume, retry and mobile layouts are handled in the client. Checkpoint dialogs are keyboard
dismissible, focus the heading, and the mobile split view switches between **Video** and **Code**
tabs. The coding split view reuses `Playground` in embedded mode, so the existing CodeMirror editor,
language runners and sandbox boundaries are unchanged. Assistant panels and project save/list
controls are hidden in embedded mode.

## Curriculum

The lesson page curriculum is grouped by module. It shows completed, video-in-progress and
not-started states, video duration and percent watched, quiz/coding indicators and module progress
counts. A resume link points at the last unfinished lesson, preferring the enrollment's last lesson
and then the lesson with the highest unfinished video progress. Enrollment and access rules are
unchanged.

## API and actions

- `GET /api/learning/video/[lessonId]` — current video state and gate.
- `POST /api/learning/video/[lessonId]/progress` — `{ positionSeconds, durationSeconds, playing,
  playbackRate, eventId }`.
- `POST /api/learning/video/[lessonId]/checkpoint` — `mode: "answer"` with `checkpointId`,
  `requestId`, `answer`, or `mode: "coding-verify"` with `checkpointId`, `requestId`.
- Admin actions: `admin-video-save`, `admin-video-remove`, `admin-video-checkpoint-save`,
  `admin-video-checkpoint-remove`.

## Verification

Automated coverage added:

- `tests/video-providers.test.ts` — YouTube/Cloudflare/hosted reference normalization, allowlist and
  caption validation.
- `tests/video-progress.test.ts` — credited time, seek resistance, deduplication, threshold and
  duration limits.
- `tests/video-cloudflare.test.ts` — RS256 token scope/signature, missing configuration and invalid
  key handling.
- `tests/video-learning.test.ts` — admin validation, progress isolation, seek resistance, duplicate
  heartbeats and attempts, video/checkpoint completion gating, coding verification, answer-key reset
  and confirmed asset replacement.

Run the suite against the isolated database:

```powershell
$env:TEST_DB='pglite'; npm test
```

Also run `npm run typecheck`, `npm run lint` and `npm run build` before release.

### Verified limits

- YouTube and Cloudflare Stream playback have **not** been verified against real customer content.
  That requires an authorized video and, for Cloudflare, the real customer code, key ID and RSA
  private key.
- Hosted playback was implemented against allowlisted/local fixture URLs. No video files were added
  to the repository and no fake course videos were seeded. Real hosted media must be supplied by the
  course owner.
- Anti-seek logic reduces trivial completion requests; it is not a substitute for DRM. A determined
  client can simulate playback timing.
- `npm install hls.js` reported 8 moderate npm audit findings that have not yet been reviewed.
