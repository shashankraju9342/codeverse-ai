import { chromium } from "playwright";
import { resolve } from "node:path";
import { mkdir } from "node:fs/promises";
import "dotenv/config";

const origin = "http://localhost:3000";
const lessonId = "python-control-flow-loops";
const password = process.env.DEMO_PASSWORD || "lNco-2oN89yFKLBpTu65FNVq";
const email = "admin@example.com";
const outDir = resolve(".local/desktop-screenshots");
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({ headless: true, channel: "chrome" });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 2, // Retina 2x for sharp screenshots
});

const page = await context.newPage();

// Ensure admin is enrolled in the course
import { db } from "../server/db";
const adminUser = await db.user.findUnique({ where: { email } });
const course = await db.course.findUnique({ where: { slug: "python-foundations" } });
if (adminUser && course) {
  await db.enrollment.upsert({
    where: { userId_courseId: { userId: adminUser.id, courseId: course.id } },
    create: { userId: adminUser.id, courseId: course.id },
    update: {},
  });
}

// Log in as admin to preview the interactive lesson
console.log("Signing in as admin...");
const login = await page.request.post(`${origin}/api/auth/sign-in/email`, {
  headers: { Origin: origin },
  data: { email, password },
});
if (!login.ok()) {
  throw new Error(`Login failed: ${login.status()} ${await login.text()}`);
}

console.log("Navigating to lesson page...");
await page.goto(`${origin}/learn/python-foundations/${lessonId}`, { waitUntil: "networkidle" });

// Wait for the interactive engine to load
const engine = page.getByRole("region", { name: "Interactive learning lesson" });
await engine.waitFor({ timeout: 15000 });

// 1. Full page desktop view
console.log("Capturing full desktop page...");
await page.screenshot({
  path: resolve(outDir, "desktop-full.png"),
  fullPage: true,
});

// 2. Desktop top view: curriculum sidebar, concept card, and loop tracer
console.log("Capturing desktop header & tracer...");
const trace = engine.getByRole("region", { name: "Watch capacity change" });
await trace.scrollIntoViewIfNeeded();
// Step one frame forward to show state in action
const next = trace.getByRole("button", { name: "Next step" });
await next.click();
await page.waitForTimeout(500);
await page.screenshot({
  path: resolve(outDir, "desktop-trace.png"),
});

// 3. Desktop code challenge & editor
console.log("Capturing desktop code challenge...");
const challenge = engine.getByRole("region", { name: "Build the booking desk" });
await challenge.scrollIntoViewIfNeeded();
// Open public examples details to show how it renders
const details = challenge.locator("details");
await details.evaluate((el: HTMLDetailsElement) => el.open = true);
await page.waitForTimeout(500);
await page.screenshot({
  path: resolve(outDir, "desktop-challenge.png"),
});

// 4. Desktop knowledge check & learning coach
console.log("Capturing desktop tutor & knowledge check...");
const coach = engine.getByRole("region", { name: "Optional learning coach" });
await coach.scrollIntoViewIfNeeded();
await page.waitForTimeout(500);
await page.screenshot({
  path: resolve(outDir, "desktop-tutor.png"),
});

await browser.close();
console.log("Desktop screenshots captured successfully in", outDir);
