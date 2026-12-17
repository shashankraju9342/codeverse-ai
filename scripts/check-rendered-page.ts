import { chromium } from "playwright";
import "dotenv/config";
import { db } from "../server/db";

async function main() {
  const user = await db.user.findFirst({ where: { email: { contains: "shashank" } } });
  console.log("Found user:", user?.email, "role:", user?.role);

  const browser = await chromium.launch({ headless: true, channel: "chrome" });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  // Sign in as admin or user
  const origin = "http://localhost:3000";
  const login = await page.request.post(`${origin}/api/auth/sign-in/email`, {
    headers: { Origin: origin },
    data: { email: "admin@example.com", password: process.env.DEMO_PASSWORD || "lNco-2oN89yFKLBpTu65FNVq" },
  });
  console.log("Login status:", login.status());

  await page.goto(`${origin}/learn/data-structures/data-structures-2`, { waitUntil: "networkidle" });

  const title = await page.title();
  console.log("Page title:", title);

  const sections = await page.evaluate(() => {
    return Array.from(document.querySelectorAll("section, h2, h3")).map(el => ({
      tag: el.tagName,
      role: el.getAttribute("aria-label") || el.getAttribute("role"),
      text: (el.textContent || "").trim().slice(0, 80),
    }));
  });

  console.log("Rendered sections/headings:", JSON.stringify(sections, null, 2));

  // Check if simulation exists
  const sim = page.locator("[aria-label*='Visual data structure']");
  const simCount = await sim.count();
  console.log("Visual data structure container count:", simCount);

  // Take a full page screenshot
  await page.screenshot({ path: "scripts/current-page.png", fullPage: true });
  console.log("Saved scripts/current-page.png");

  await browser.close();
}

main().catch(console.error).finally(() => process.exit(0));
