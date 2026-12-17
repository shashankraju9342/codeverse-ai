import { createPrivateKey, createSign } from "node:crypto";

export type CloudflareConfig = {
  customerCode: string;
  keyId: string;
  privateKey: string;
};

const base64url = (value: Buffer | string) =>
  Buffer.from(value).toString("base64").replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");

export function cloudflareConfig(
  env: Record<string, string | undefined> = process.env,
): CloudflareConfig | null {
  const customerCode = env.CLOUDFLARE_STREAM_CUSTOMER_CODE?.trim();
  const keyId = env.CLOUDFLARE_STREAM_SIGNING_KEY_ID?.trim();
  const privateKey = env.CLOUDFLARE_STREAM_SIGNING_PRIVATE_KEY?.replaceAll("\\n", "\n").trim();
  if (!customerCode || !keyId || !privateKey) return null;
  if (!/^[a-z0-9-]+$/i.test(customerCode)) return null;
  return { customerCode, keyId, privateKey };
}

export function cloudflareConfigured(env: Record<string, string | undefined> = process.env) {
  return cloudflareConfig(env) !== null;
}

/** Signs a short-lived, video-scoped Cloudflare Stream playback token. */
export function signCloudflareToken(
  videoUid: string,
  config: CloudflareConfig,
  options: { ttlSeconds?: number; now?: number } = {},
) {
  const now = Math.floor((options.now ?? Date.now()) / 1000);
  const ttl = Math.min(Math.max(options.ttlSeconds ?? 3600, 60), 24 * 60 * 60);
  const header = base64url(JSON.stringify({ alg: "RS256", kid: config.keyId, typ: "JWT" }));
  const payload = base64url(
    JSON.stringify({
      sub: videoUid,
      kid: config.keyId,
      iat: now,
      nbf: now - 10,
      exp: now + ttl,
    }),
  );
  const signingInput = `${header}.${payload}`;
  const key = createPrivateKey(config.privateKey);
  const signature = createSign("RSA-SHA256").update(signingInput).sign(key);
  return `${signingInput}.${base64url(signature)}`;
}

export function cloudflarePlayback(
  videoUid: string,
  options: { ttlSeconds?: number; now?: number; env?: Record<string, string | undefined> } = {},
) {
  const config = cloudflareConfig(options.env);
  if (!config) {
    return {
      hlsUrl: null,
      thumbnailUrl: null,
      unavailable:
        "Cloudflare Stream playback is not configured. Set the customer code, signing key ID and signing private key on the server.",
    };
  }
  try {
    const token = signCloudflareToken(videoUid, config, options);
    const base = `https://customer-${config.customerCode}.cloudflarestream.com`;
    return {
      hlsUrl: `${base}/${token}/manifest/video.m3u8`,
      thumbnailUrl: `${base}/${token}/thumbnails/thumbnail.jpg`,
      unavailable: null,
    };
  } catch {
    return {
      hlsUrl: null,
      thumbnailUrl: null,
      unavailable:
        "Cloudflare Stream signing failed. Check that the configured signing private key is a valid RSA key.",
    };
  }
}
