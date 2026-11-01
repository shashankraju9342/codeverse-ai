import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = fileURLToPath(new URL("../", import.meta.url));
const vendor = path.join(root, "vendor/threeui");
const bundle = JSON.parse(await readFile(path.join(vendor, "registered-source.json"), "utf8"));

for (const file of [...bundle.files, ...bundle.assets]) {
  const relative = file.path.endsWith("/LandingPages.tsx")
    ? "registered/LandingPages.tsx.txt"
    : file.path;
  const filename = file.path.startsWith("public/")
    ? path.join(root, file.path)
    : path.join(vendor, relative);
  const bytes = await readFile(filename);
  const hash = createHash("sha256").update(bytes).digest("hex");
  if (hash !== file.sha256 || bytes.length !== file.bytes) {
    throw new Error(`ThreeUI source verification failed: ${file.path}`);
  }
}

const componentSource = bundle.files.find(file => file.role === "component").code;
const originalExport = componentSource.match(
  /export function KageLandingPage\([\s\S]*?\n}/,
)?.[0];
const entry = await readFile(path.join(vendor, "src/shaders/landing-pages/KageLandingPage.tsx"), "utf8");
if (!originalExport || !entry.includes(originalExport)) {
  throw new Error("Kage component differs from the registered export.");
}

const font = await readFile(path.join(vendor, "src/shaders/fonts/fragment-mono.woff2"));
if (createHash("sha256").update(font).digest("hex") !== "4f4dc27f4a770c0d02fde800daa836c8adc0d1e423b28da74baaf0d1cc3ab96c") {
  throw new Error("The original shared stylesheet font has changed.");
}

console.log(`Verified ${bundle.files.length} registered source files and ${bundle.assets.length} binary assets.`);
