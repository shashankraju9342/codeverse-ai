import { build } from "esbuild";
import { mkdir, copyFile } from "node:fs/promises";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
await mkdir("public/ide-assets", { recursive: true });
await build({
  entryPoints: ["features/ide/runtime.worker.ts"],
  outfile: "public/ide-assets/runtime.js",
  bundle: true,
  platform: "browser",
  conditions: ["browser"],
  format: "iife",
  target: "es2022",
  minify: true,
  legalComments: "eof",
});
await copyFile(
  require.resolve("@jitl/quickjs-wasmfile-release-sync/wasm"),
  "public/ide-assets/quickjs.wasm",
);
await copyFile(require.resolve("sql.js/dist/sql-wasm.js"), "public/ide-assets/sql-wasm.js");
await copyFile(require.resolve("sql.js/dist/sql-wasm.wasm"), "public/ide-assets/sql-wasm.wasm");
console.log("Built local IDE worker and pinned WASM assets.");
