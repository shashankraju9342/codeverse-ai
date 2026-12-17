import { chromium } from "playwright";
import { resolve } from "node:path";
import { mkdir } from "node:fs/promises";
import "dotenv/config";
import { db } from "../server/db";

const origin = "http://localhost:3000";
const courseSlug = "data-structures";
const lessonId = "data-structures-2";
const password = process.env.DEMO_PASSWORD || "lNco-2oN89yFKLBpTu65FNVq";
const email = "admin@example.com";
const outDir = resolve(".local/desktop-screenshots");
await mkdir(outDir, { recursive: true });

// Ensure admin is enrolled in the data-structures course
const adminUser = await db.user.findUnique({ where: { email } });
const course = await db.course.findUnique({ where: { slug: courseSlug } });
if (adminUser && course) {
  await db.enrollment.upsert({
    where: { userId_courseId: { userId: adminUser.id, courseId: course.id } },
    create: { userId: adminUser.id, courseId: course.id },
    update: {},
  });
}

const browser = await chromium.launch({ headless: true, channel: "chrome" });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 2,
});

const page = await context.newPage();

console.log("Signing in as admin...");
const login = await page.request.post(`${origin}/api/auth/sign-in/email`, {
  headers: { Origin: origin },
  data: { email, password },
});
if (!login.ok()) {
  throw new Error(`Login failed: ${login.status()} ${await login.text()}`);
}

console.log("Navigating to DSA lesson page...");
await page.goto(`${origin}/learn/${courseSlug}/${lessonId}`, { waitUntil: "networkidle" });

const engine = page.getByRole("region", { name: "Interactive learning lesson" });
await engine.waitFor({ timeout: 15000 });

console.log("Capturing full DSA desktop page...");
await page.screenshot({
  path: resolve(outDir, "dsa-desktop-full.png"),
  fullPage: true,
});

console.log("Capturing DSA visual stack simulation...");
const sim = engine.getByRole("region", { name: "Visual Stack: Trace Bracket Matching" });
await sim.scrollIntoViewIfNeeded();
// Click next step to show elements in the stack
const nextBtn = sim.getByRole("button", { name: "Next step" });
await nextBtn.click(); // step 2
await page.waitForTimeout(300);
await nextBtn.click(); // step 3: two elements on stack
await page.waitForTimeout(500);
await page.screenshot({
  path: resolve(outDir, "dsa-desktop-sim.png"),
});

console.log("Capturing DSA code challenge...");
const challenge = engine.getByRole("region", { name: "Build a Balanced Brackets Validator" });
await challenge.scrollIntoViewIfNeeded();
const details = challenge.locator("details");
await details.evaluate((el: HTMLDetailsElement) => (el.open = true));
await page.waitForTimeout(500);
await page.screenshot({
  path: resolve(outDir, "dsa-desktop-challenge.png"),
});

console.log("Capturing DSA mobile view...");
await page.setViewportSize({ width: 390, height: 844 });
await page.reload({ waitUntil: "networkidle" });
await sim.scrollIntoViewIfNeeded();
await nextBtn.click();
await page.waitForTimeout(500);
await page.screenshot({
  path: resolve(outDir, "dsa-mobile.png"),
});

await browser.close();
console.log("DSA screenshots captured successfully in", outDir);
process.exit(0);

