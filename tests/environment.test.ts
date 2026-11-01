import { describe, it, expect } from "vitest";
import { validateEnvironment } from "../server/environment";
const staging = {
  APP_ENV: "staging",
  DATABASE_URL: "postgresql://app:placeholder@127.0.0.1:5441/codeverse_staging",
  AUTH_SECRET: "x".repeat(40),
  NEXT_PUBLIC_APP_URL: "http://localhost:3001",
  LOCAL_STAGING: "1",
  EMAIL_TRANSPORT: "resend",
  RESEND_API_KEY: "test-provider-placeholder",
  EMAIL_FROM: "Codeverse <hello@codeverse.test>",
};
describe("environment isolation", () => {
  it("fails closed when hosted email configuration is missing or uses the provider test sender", () => {
    const hosted = {
      ...staging,
      NEXT_PUBLIC_APP_URL: "https://staging.codeverse.test",
      LOCAL_STAGING: "",
    };
    expect(validateEnvironment(hosted).environment).toBe("staging");
    expect(() => validateEnvironment({ ...hosted, RESEND_API_KEY: "" })).toThrow("API key");
    expect(() => validateEnvironment({ ...hosted, EMAIL_TRANSPORT: "" })).toThrow(
      "Resend transport",
    );
    for (const EMAIL_FROM of [
      "",
      "not-an-email",
      "Codeverse <onboarding@resend.dev>",
      "hello@your-domain.example",
    ])
      expect(() => validateEnvironment({ ...hosted, EMAIL_FROM })).toThrow("sender domain");
    expect(
      validateEnvironment({ ...staging, EMAIL_TRANSPORT: "local", RESEND_API_KEY: "" }).environment,
    ).toBe("staging");
  });
  it("requires an explicit production environment and keeps malformed connection secrets out of errors", () => {
    expect(() =>
      validateEnvironment({ DATABASE_URL: staging.DATABASE_URL, NODE_ENV: "production" }),
    ).toThrow("explicit APP_ENV");
    expect(() =>
      validateEnvironment({ ...staging, MIGRATION_DATABASE_URL: "private-invalid-value" }),
    ).toThrow("Invalid MIGRATION_DATABASE_URL.");
    expect(() => validateEnvironment({ ...staging, APP_ENV: "production" })).toThrow(
      "codeverse_production",
    );
  });
  it("accepts explicit local staging and rejects development database or migration mismatches", () => {
    expect(validateEnvironment(staging).environment).toBe("staging");
    expect(() =>
      validateEnvironment({
        ...staging,
        DATABASE_URL: "postgresql://app:placeholder@localhost:5440/codeverse_development",
      }),
    ).toThrow("dedicated");
    expect(() =>
      validateEnvironment({
        ...staging,
        MIGRATION_DATABASE_URL:
          "postgresql://owner:placeholder@localhost:5440/codeverse_development",
      }),
    ).toThrow("targets must match");
  });
  it("rejects LAN origins, demo credentials, insecure hosted origins and unverified remote database TLS", () => {
    expect(() =>
      validateEnvironment({
        ...staging,
        NEXT_PUBLIC_APP_URL: "https://staging.example.com",
        EMAIL_TRANSPORT: "local",
      }),
    ).toThrow("Local email transport");
    expect(() =>
      validateEnvironment({
        ...staging,
        DATABASE_URL:
          "postgresql://app:placeholder@db.example.com/codeverse_staging?sslmode=verify-full",
        MIGRATION_DATABASE_URL:
          "postgresql://owner:placeholder@db.example.com/codeverse_staging?sslmode=disable",
      }),
    ).toThrow("migration connections require verified TLS");
    expect(() =>
      validateEnvironment({ ...staging, LOCAL_NETWORK_ORIGIN: "http://192.168.1.2:3000" }),
    ).toThrow("LAN");
    expect(() => validateEnvironment({ ...staging, DEMO_PASSWORD: "placeholder" })).toThrow("Demo");
    expect(() =>
      validateEnvironment({ ...staging, NEXT_PUBLIC_APP_URL: "http://staging.example.com" }),
    ).toThrow("HTTPS");
    expect(() =>
      validateEnvironment({
        ...staging,
        DATABASE_URL:
          "postgresql://app:placeholder@db.example.com/codeverse_staging?sslmode=disable",
      }),
    ).toThrow("verified TLS");
  });
});
