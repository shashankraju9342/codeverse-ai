import type { CaptionTrack, VideoProvider } from "./types";

export class VideoReferenceError extends Error {
  constructor(
    message: string,
    public code:
      | "INVALID_REFERENCE"
      | "UNSAFE_URL"
      | "HOST_NOT_ALLOWED"
      | "INVALID_CAPTIONS" = "INVALID_REFERENCE",
  ) {
    super(message);
    this.name = "VideoReferenceError";
  }
}

export type MediaOptions = {
  allowlist?: string[];
  appOrigin?: string;
  allowLocalHttp?: boolean;
};

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const CLOUDFLARE_UID = /^[a-f0-9]{32}$/i;
const YOUTUBE_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com",
  "youtu.be",
  "www.youtu.be",
]);
const YOUTUBE_PATH_KINDS = new Set(["embed", "shorts", "live", "v"]);

export function parseYouTubeId(raw: string): string | null {
  const value = raw.trim();
  if (YOUTUBE_ID.test(value)) return value;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase();
  if (!YOUTUBE_HOSTS.has(host)) return null;
  if (host.endsWith("youtu.be")) {
    const id = url.pathname.split("/").filter(Boolean)[0];
    return id && YOUTUBE_ID.test(id) ? id : null;
  }
  if (url.pathname === "/watch" || url.pathname === "/watch/") {
    const id = url.searchParams.get("v");
    return id && YOUTUBE_ID.test(id) ? id : null;
  }
  const parts = url.pathname.split("/").filter(Boolean);
  if (parts.length >= 2 && YOUTUBE_PATH_KINDS.has(parts[0]) && YOUTUBE_ID.test(parts[1]))
    return parts[1];
  return null;
}

export function parseCloudflareStreamUid(raw: string): string | null {
  const value = raw.trim();
  if (CLOUDFLARE_UID.test(value)) return value.toLowerCase();
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (!/^customer-[a-z0-9-]+\.cloudflarestream\.com$/i.test(url.hostname)) return null;
  const uid = url.pathname.split("/").filter(Boolean)[0];
  return uid && CLOUDFLARE_UID.test(uid) ? uid.toLowerCase() : null;
}

export function mediaOrigins(options: MediaOptions = {}): string[] {
  const origins = new Set<string>();
  const appOrigin = options.appOrigin?.trim();
  if (appOrigin) {
    try {
      origins.add(new URL(appOrigin).origin);
    } catch {
      /* Configuration validation reports the app URL separately. */
    }
  }
  for (const item of options.allowlist ?? []) {
    const value = item.trim();
    if (!value) continue;
    try {
      const url = new URL(value);
      if (url.protocol === "https:") origins.add(url.origin);
      else if (options.allowLocalHttp && url.protocol === "http:" && isLocalHost(url.hostname))
        origins.add(url.origin);
    } catch {
      /* Ignore malformed allowlist entries; environment validation reports them. */
    }
  }
  return [...origins];
}

function isLocalHost(hostname: string) {
  return ["localhost", "127.0.0.1", "::1"].includes(hostname.toLowerCase());
}

function hostAllowed(url: URL, options: MediaOptions) {
  if (url.protocol === "https:") {
    if (options.allowLocalHttp && isLocalHost(url.hostname)) return true;
    return mediaOrigins(options).includes(url.origin);
  }
  if (url.protocol === "http:" && options.allowLocalHttp && isLocalHost(url.hostname)) {
    if (options.appOrigin) {
      try {
        if (new URL(options.appOrigin).origin === url.origin) return true;
      } catch {
        /* fall through to the allowlist */
      }
    }
    return mediaOrigins(options).includes(url.origin);
  }
  return false;
}

export function parseHostedUrl(raw: string, options: MediaOptions = {}): string {
  const value = raw.trim();
  if (!value) throw new VideoReferenceError("Enter a hosted video URL.", "INVALID_REFERENCE");
  if (/^(javascript|data|file|blob):/i.test(value))
    throw new VideoReferenceError("Unsafe video URLs are not allowed.", "UNSAFE_URL");
  let url: URL;
  try {
    url = new URL(value, options.appOrigin);
  } catch {
    throw new VideoReferenceError("Enter a valid video URL.", "INVALID_REFERENCE");
  }
  if (url.username || url.password)
    throw new VideoReferenceError("Video URLs must not contain credentials.", "UNSAFE_URL");
  if (url.hash)
    throw new VideoReferenceError("Remove the fragment from the video URL.", "INVALID_REFERENCE");
  if (!hostAllowed(url, options))
    throw new VideoReferenceError(
      "This media host is not allowlisted. Add its exact origin to VIDEO_HOST_ALLOWLIST.",
      "HOST_NOT_ALLOWED",
    );
  return url.toString();
}

export function assertMediaUrl(raw: string, options: MediaOptions = {}): string {
  return parseHostedUrl(raw, options);
}

export function parseCaptionTracks(value: unknown, options: MediaOptions = {}): CaptionTrack[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) throw new VideoReferenceError("Captions must be a list.", "INVALID_CAPTIONS");
  if (value.length > 12) throw new VideoReferenceError("Use at most 12 caption tracks.", "INVALID_CAPTIONS");
  const seen = new Set<string>();
  return value.map((item) => {
    if (!item || typeof item !== "object")
      throw new VideoReferenceError("Each caption track needs a source and label.", "INVALID_CAPTIONS");
    const record = item as Record<string, unknown>;
    const label = typeof record.label === "string" ? record.label.trim() : "";
    const srclang = typeof record.srclang === "string" ? record.srclang.trim() : "";
    const src = typeof record.src === "string" ? record.src.trim() : "";
    if (!label || label.length > 80)
      throw new VideoReferenceError("Caption labels must be 1–80 characters.", "INVALID_CAPTIONS");
    if (!/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$/.test(srclang))
      throw new VideoReferenceError(
        "Caption language codes look like en, en-US or pt-BR.",
        "INVALID_CAPTIONS",
      );
    if (seen.has(srclang))
      throw new VideoReferenceError("Each caption language may appear only once.", "INVALID_CAPTIONS");
    seen.add(srclang);
    return {
      src: parseHostedUrl(src, options),
      label,
      srclang,
      default: record.default === true,
    };
  });
}

export function normalizeVideoReference(
  provider: VideoProvider,
  raw: string,
  options: MediaOptions = {},
): string {
  if (provider === "YOUTUBE") {
    const id = parseYouTubeId(raw);
    if (!id)
      throw new VideoReferenceError(
        "Enter a YouTube video ID or a youtube.com / youtu.be watch link.",
        "INVALID_REFERENCE",
      );
    return id;
  }
  if (provider === "CLOUDFLARE_STREAM") {
    const uid = parseCloudflareStreamUid(raw);
    if (!uid)
      throw new VideoReferenceError(
        "Enter a Cloudflare Stream video UID (32 hexadecimal characters).",
        "INVALID_REFERENCE",
      );
    return uid;
  }
  return parseHostedUrl(raw, options);
}

export function videoReferenceLabel(provider: VideoProvider) {
  if (provider === "YOUTUBE") return "YouTube video ID or URL";
  if (provider === "CLOUDFLARE_STREAM") return "Cloudflare Stream video UID";
  return "Hosted video URL";
}
