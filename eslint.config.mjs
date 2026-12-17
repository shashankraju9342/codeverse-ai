import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
export default defineConfig([
  ...nextVitals,
  ...nextTs,
  // These dynamic server pages query a request-time reporting window. They are
  // never compiled as client components or cached between requests.
  {
    files: [
      "app/(platform)/dashboard/page.tsx",
      "app/(platform)/gate/analytics/page.tsx",
      "app/(platform)/gate/mock-tests/**/page.tsx",
      "app/(platform)/leaderboard/page.tsx",
    ],
    rules: { "react-hooks/purity": "off" },
  },
  globalIgnores([
    ".next/**",
    ".next-staging/**",
    ".next-course-test/**",
    "generated/**",
    "public/ide-assets/**",
    "public/landing-pages/secret-pathways-assets/three.min.js",
    "vendor/**",
    ".local/**",
    "playwright-report/**",
    "test-results/**",
  ]),
]);
