import type { NextConfig } from "next";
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
    webpackMemoryOptimizations: true,
    devMemoryThresholdRestart: process.env.DISABLE_DEV_MEMORY_RESTART !== "1",
  },
  distDir: process.env.APP_ENV === "staging" ? ".next-staging" : ".next",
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
            value:
              "default-src 'self'; script-src 'self' 'unsafe-inline'" +
              (process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : "") +
              "; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self'; connect-src 'self'; frame-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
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
