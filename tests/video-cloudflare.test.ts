import { describe, expect, it } from "vitest";
import { createPublicKey, createVerify, generateKeyPairSync } from "node:crypto";
import {
  cloudflareConfig,
  cloudflarePlayback,
  signCloudflareToken,
} from "../server/video-cloudflare";

const { privateKey, publicKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  publicKeyEncoding: { type: "spki", format: "pem" },
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
});

const config = {
  customerCode: "demo-customer",
  keyId: "signing-key-1",
  privateKey,
};

describe("Cloudflare Stream signing", () => {
  it("signs a short-lived RS256 token scoped to one video", () => {
    const now = 1_800_000_000_000;
    const token = signCloudflareToken("0123456789abcdef0123456789abcdef", config, {
      ttlSeconds: 600,
      now,
    });
    const [header, payload, signature] = token.split(".");
    const headerJson = JSON.parse(Buffer.from(header, "base64url").toString("utf8"));
    const payloadJson = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    expect(headerJson).toEqual({ alg: "RS256", kid: "signing-key-1", typ: "JWT" });
    expect(payloadJson.sub).toBe("0123456789abcdef0123456789abcdef");
    expect(payloadJson.kid).toBe("signing-key-1");
    expect(payloadJson.exp - payloadJson.iat).toBe(600);
    const verified = createVerify("RSA-SHA256")
      .update(`${header}.${payload}`)
      .verify(createPublicKey(publicKey), Buffer.from(signature, "base64url"));
    expect(verified).toBe(true);
    expect(
      createVerify("RSA-SHA256")
        .update(`${header}.${payload}x`)
        .verify(createPublicKey(publicKey), Buffer.from(signature, "base64url")),
    ).toBe(false);
  });

  it("returns an explicit unavailable message when signing is not configured", () => {
    expect(cloudflareConfig({})).toBeNull();
    expect(
      cloudflareConfig({
        CLOUDFLARE_STREAM_CUSTOMER_CODE: "demo",
        CLOUDFLARE_STREAM_SIGNING_KEY_ID: "key",
      }),
    ).toBeNull();
    const playback = cloudflarePlayback("0123456789abcdef0123456789abcdef", { env: {} });
    expect(playback.hlsUrl).toBeNull();
    expect(playback.unavailable).toMatch(/not configured/);
  });

  it("builds a signed HLS URL and rejects an invalid private key", () => {
    const env = {
      CLOUDFLARE_STREAM_CUSTOMER_CODE: "demo-customer",
      CLOUDFLARE_STREAM_SIGNING_KEY_ID: "signing-key-1",
      CLOUDFLARE_STREAM_SIGNING_PRIVATE_KEY: privateKey,
    };
    const playback = cloudflarePlayback("0123456789abcdef0123456789abcdef", { env });
    expect(playback.unavailable).toBeNull();
    expect(playback.hlsUrl).toMatch(
      /^https:\/\/customer-demo-customer\.cloudflarestream\.com\/.+\/manifest\/video\.m3u8$/,
    );
    expect(playback.thumbnailUrl).toContain("/thumbnails/thumbnail.jpg");

    const broken = cloudflarePlayback("0123456789abcdef0123456789abcdef", {
      env: { ...env, CLOUDFLARE_STREAM_SIGNING_PRIVATE_KEY: "not-a-key" },
    });
    expect(broken.hlsUrl).toBeNull();
    expect(broken.unavailable).toMatch(/signing failed/);
  });
});
