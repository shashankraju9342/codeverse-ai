import { afterEach, expect, it, vi } from "vitest";
import { sendEmail } from "../services/email";
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
it("uses the Resend API with a timeout and requires a delivery acceptance receipt", async () => {
  vi.stubEnv("EMAIL_TRANSPORT", "resend");
  vi.stubEnv("RESEND_API_KEY", "unit-test-placeholder");
  vi.stubEnv("EMAIL_FROM", "Codeverse <hello@example.test>");
  const fetch = vi
    .fn()
    .mockResolvedValue(new Response(JSON.stringify({ id: "test-receipt" }), { status: 200 }));
  vi.stubGlobal("fetch", fetch);
  await sendEmail("student@example.test", "Verify", "Synthetic message");
  expect(fetch.mock.calls[0][0]).toBe("https://api.resend.com/emails");
  const options = fetch.mock.calls[0][1];
  expect(options.signal).toBeInstanceOf(AbortSignal);
  expect(JSON.parse(options.body)).toMatchObject({
    to: ["student@example.test"],
    from: "Codeverse <hello@example.test>",
  });
  fetch.mockResolvedValue(new Response("private-provider-error", { status: 403 }));
  await expect(sendEmail("student@example.test", "Verify", "Synthetic message")).rejects.toThrow(
    "Email provider rejected the request",
  );
  fetch.mockResolvedValue(new Response("{}", { status: 200 }));
  await expect(sendEmail("student@example.test", "Verify", "Synthetic message")).rejects.toThrow(
    "invalid receipt",
  );
});
it("rejects missing provider settings and local mailboxes in production", async () => {
  vi.stubEnv("EMAIL_TRANSPORT", "resend");
  vi.stubEnv("RESEND_API_KEY", "");
  await expect(sendEmail("student@example.test", "Verify", "Synthetic message")).rejects.toThrow(
    "configured",
  );
  vi.stubEnv("EMAIL_TRANSPORT", "local");
  vi.stubEnv("APP_ENV", "production");
  await expect(sendEmail("student@example.test", "Verify", "Synthetic message")).rejects.toThrow(
    "live email provider",
  );
});
