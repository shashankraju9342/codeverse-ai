import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

async function origins(mode: string, appURL: string, networkURL = "") {
  vi.resetModules();
  vi.stubEnv("NODE_ENV", mode);
  vi.stubEnv("NEXT_PUBLIC_APP_URL", appURL);
  vi.stubEnv("LOCAL_NETWORK_ORIGIN", networkURL);
  return import("../server/origins");
}

it("accepts both loopback names in development on the configured port", async () => {
  for (const hostname of ["localhost", "127.0.0.1"]) {
    const { trustedOrigins } = await origins("development", `http://${hostname}:3000`);
    expect(trustedOrigins).toEqual(
      expect.arrayContaining(["http://localhost:3000", "http://127.0.0.1:3000"]),
    );
    expect(trustedOrigins).toHaveLength(2);
    expect(trustedOrigins).not.toContain("http://127.0.0.1:3001");
  }
});

it("keeps production restricted to the configured app origin", async () => {
  const { trustedOrigins, authBaseURL } = await origins(
    "production",
    "https://codeverse.example",
    "http://192.168.1.2:3000",
  );
  expect(trustedOrigins).toEqual(["https://codeverse.example"]);
  expect(authBaseURL).toBe("https://codeverse.example");
});

it("preserves explicitly configured development LAN access", async () => {
  const { trustedOrigins, authBaseURL } = await origins(
    "development",
    "http://localhost:3000",
    "http://192.168.1.2:3000",
  );
  expect(trustedOrigins).toContain("http://192.168.1.2:3000");
  expect(authBaseURL).toBe("http://192.168.1.2:3000");
});
