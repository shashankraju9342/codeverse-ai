import type { NextConfig } from "next";

const mediaOrigins = [
  ...new Set(
    (process.env.VIDEO_HOST_ALLOWLIST ?? "")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean)
      .flatMap((value) => {
        try {
          const url = new URL(value);
          if (url.protocol === "https:") return [url.origin];
          if (
            process.env.NODE_ENV === "development" &&
            url.protocol === "http:" &&
            ["localhost", "127.0.0.1"].includes(url.hostname)
          )
            return [url.origin];
        } catch {
          /* Environment validation reports malformed media origins. */
        }
        return [];
      }),
  ),
];
const hostedMedia = mediaOrigins.join(" ");
const localMedia =
  process.env.NODE_ENV === "development" ? "http://localhost:* http://127.0.0.1:*" : "";
const cloudflareStream = "https://*.cloudflarestream.com";
const youtubeFrames = "https://www.youtube-nocookie.com https://www.youtube.com";
const videoCsp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'" +
    (process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : "") +
    " https://www.youtube.com",
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: https://i.ytimg.com ${cloudflareStream} ${hostedMedia}`.trim(),
  "font-src 'self'",
  `connect-src 'self' ${cloudflareStream} ${hostedMedia}`.trim(),
  `media-src 'self' blob: ${cloudflareStream} ${hostedMedia} ${localMedia}`.trim(),
  "worker-src 'self' blob:",
  `frame-src 'self' ${youtubeFrames}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const config: NextConfig = {
  transpilePackages: ["@designcodeio/threeui"],
  outputFileTracingIncludes: {
    "/api/notebooks/*/sources": [
      "./services/pdf-extract.mjs",
      "./node_modules/pdfjs-dist/**/*",
      "./node_modules/@napi-rs/canvas/**/*",
    ],
  },
  logging: {
    incomingRequests: {
      ignore: [/\/api\/auth\/(?:verify-email|reset-password)/, /\/reset-password/],
    },
  },
  experimental: {
    agentUpgrade: "security",
    devMemoryThresholdRestart: process.env.DISABLE_DEV_MEMORY_RESTART !== "1",
  },
  distDir:
    process.env.COURSE_BROWSER_TEST === "1"
      ? ".next-course-test"
      : process.env.APP_ENV === "staging"
        ? ".next-staging"
        : ".next",
  allowedDevOrigins: process.env.LOCAL_NETWORK_ORIGIN
    ? [new URL(process.env.LOCAL_NETWORK_ORIGIN).hostname]
    : [],
  serverExternalPackages: ["@prisma/client", "@prisma/adapter-pg", "pg"],
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          {
            key: "Content-Security-Policy",
            value: videoCsp,
          },
        ],
      },
      {
        // The authored Kage document runs inside its original same-origin frame.
        source: "/landing-pages/kage.html",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          {
            key: "Content-Security-Policy",
            value:
              "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'",
          },
        ],
      },
      {
        source: "/ide-assets/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value:
              "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; object-src 'none'",
          },
          { key: "Cache-Control", value: "no-cache" },
        ],
      },
      ...["/api/auth/:path*", "/reset-password", "/verify-email"].map((source) => ({
        source,
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "Cache-Control", value: "no-store" },
        ],
      })),
    ];
  },
};
export default config;
