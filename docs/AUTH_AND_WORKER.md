# Authentication and expiration operations

## Email and accounts

Email verification is required in every environment. Existing verified accounts remain usable. Existing unverified accounts must verify; their learner records are preserved. Sign-up validates names and a 10–128 character password. Better Auth owns password hashing, sessions and recovery; no parallel authentication system was introduced.

Verification JWTs expire in 30 minutes. A SHA-256 identifier in the existing Verification table provides an atomic single-use claim before Better Auth checks the JWT. Consumed markers remain until expiration so a concurrent delivery retry cannot resurrect a used token; remaining links are marked consumed after verification. Old links issued before Day 2 have no claim record and must be resent. Verification does not automatically sign a browser into a different account; the user signs in explicitly afterward.

Password reset links expire in 15 minutes. Better Auth hashes reset identifiers and atomically consumes them, checks password length before consumption, and revokes all user sessions after reset. Legacy reset identifiers remain subject to Better Auth's compatibility lookup and original expiration; new identifiers are hashed. Passwords use the existing Better Auth hashing implementation, never plaintext storage. Cookies remain HttpOnly, SameSite=Lax, host-only and persistent for seven days, with daily refresh. HTTPS config sets Secure. Cookie session caching is disabled so revocation/expiration is checked against PostgreSQL.

Registration, resend and recovery requests have an additional per-address limit of four per 15 minutes, stored atomically in PostgreSQL using a hashed identity. Sign-in also limits an address to ten attempts per minute independently of forwarding headers. Existing IP-based authentication limits also remain. Redirects for email verification/reset are selected by the backend. Unknown-account resend/recovery responses are generic. Delivery failures produce a structured `auth-email-delivery-failed` event without exposing addresses, links or provider responses; they do not change those public responses into an account-existence oracle. Monitor this event and have the user retry after the provider is restored; there is no automatic email retry queue in this sprint.

## Transports

October 12 follow-up: the private development configuration now has a Resend key and test sender. The user confirmed inbox delivery, registration/verification through the real email link, sign-in and password recovery. PostgreSQL confirmed verified status, removal of the recorded pre-reset session and one new active session. The `resend.dev` sender is restricted to the Resend account email; a verified owned domain is required before sending to other students. Local staging remains on its test mailbox. Keep automated mailbox-based tests on `EMAIL_TRANSPORT=local`; do not run them against a web server configured for live email.

- Development: absent provider credentials use the private ignored `.local/mailbox.ndjson`.
- Loopback staging only: explicitly set `EMAIL_TRANSPORT=local` and `LOCAL_STAGING=1`, with a localhost/127.0.0.1 application origin. It uses `.local/mailbox-staging.ndjson`.
- Hosted staging/production: set `EMAIL_TRANSPORT=resend`, `RESEND_API_KEY`, `EMAIL_FROM`, and an HTTPS `NEXT_PUBLIC_APP_URL`. Never copy a local mailbox into a deployment artifact.

Resend delivery uses its existing HTTPS API, a ten-second timeout, and requires an accepted-message ID. A provider acceptance receipt is not proof of inbox delivery; the local live test above also obtained user confirmation. Automated tests use local transport and mocked provider responses. For broader student delivery: verify an owned sender domain in Resend, publish its supplied DNS records, configure the private API key/sender, rebuild for the hosted origin, and repeat verification/recovery acceptance through real recipient inboxes. Confirm provider delivery/bounce events and hosted cookie/proxy behavior. Do not paste credentials into chat.

References: [Resend send-email API](https://resend.com/docs/api-reference/emails/send-email), [Better Auth email verification](https://better-auth.com/docs/concepts/email). Installed Better Auth source was also reviewed for atomic reset consumption, hashing and session behavior.

Token-bearing auth/reset routes are excluded from Next development request logging. Authentication logger output contains only a generic event and level. Auth/reset responses use no-store/no-referrer. Configure any hosted reverse proxy/access logger to omit token-bearing URLs too; that external configuration remains unverified.

## Independent exam expiration worker

Run one long-lived worker for each deployed environment, independent of the web application and browsers:

```sh
npm run with-env -- development worker:expiration
npm run with-env -- staging worker:expiration
```

It runs immediately and every 60 seconds by default (`EXPIRATION_INTERVAL_MS`, range 1–300 seconds), processing at most 50 due attempts per sweep. Deadlines and saved answers are durable in PostgreSQL; a restarted worker catches up on overdue attempts. It retries subsequent sweeps after errors, supports SIGINT/SIGTERM shutdown, and emits only counts/timestamps/error categories. It does not depend on a Next request or open tab.

For a platform scheduler, use the bounded one-shot command every minute instead of a long-lived process:

```sh
npm run with-env -- staging worker:expiration --once
```

The worker and manual submission share the existing serializable scoring transaction, retry handling and unique reward/request keys. Every transaction rechecks submission state and, for automatic finalization, the deadline. Results record `submissionReason=EXPIRED` or `MANUAL`; legacy results keep null. Late saves are rejected server-side even before a sweep. Returning to an expired attempt also finalizes it as a fallback. No client-supplied clock or finalization status is trusted.

Use `npm run with-env -- development worker:status` (or staging) to inspect the durable heartbeat and overdue count. It exits nonzero when the last successful sweep is older than three configured intervals or has failures. A one-shot failed sweep exits nonzero too. Pending backlog is reported even when a sweep succeeded; operators should monitor sustained backlog. A malformed attempt is retained and logged, never silently dropped.

On a hosted deployment, supervise this process with the host's worker/process service and restart policy, or configure its scheduler for the one-shot command. A serverless web deployment alone does not start this worker. No hosted service account or OS boot-time task has been installed by this sprint. The local process must be restarted after the workstation stops.

## Reproducible restart acceptance

The following creates only labelled synthetic fixtures in the selected local environment. Keep the private manifest; do not regenerate it between prepare and verify.

```sh
# With the corresponding web application running:
npm run with-env -- staging check:day2 prepare
# Stop the web application. Advance only the synthetic fixture deadline:
npm run with-env -- staging check:day2 expire
# The independent worker can run while the web application is stopped:
npm run with-env -- staging worker:expiration --once
# Restart the web application, then:
npm run with-env -- staging check:day2 verify
```

Repeat with development. This checks persisted verification, reset-password validity, old-password rejection, revoked sessions, the original new session, consumed links, a resumable active exam and an expired scored result. Synthetic records are retained for inspection. Browser tests additionally close and relaunch an actual Chrome process and restore its persistent cookies; the application does not store authentication tokens in localStorage.
