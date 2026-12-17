import { chromium } from "playwright";
import { resolve } from "node:path";
import "dotenv/config";

async function main() {
  const artifactDir = "C:/Users/shash/.gemini/antigravity/brain/cdab8ecc-082d-48ce-b895-b4e0656a4448";
  const origin = "http://127.0.0.1:3000";

  const browser = await chromium.launch({ headless: true, channel: "chrome" });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();

  // Log in as admin
  await page.request.post(`${origin}/api/auth/sign-in/email`, {
    headers: { Origin: origin },
    data: { email: "admin@example.com", password: process.env.DEMO_PASSWORD || "lNco-2oN89yFKLBpTu65FNVq" },
  });

  await page.goto(`${origin}/learn/data-structures/data-structures-2`, { waitUntil: "networkidle" });

  // 1. Screenshot of the Visual Stack Simulation
  const sim = page.getByRole("region", { name: "Visual Stack: Trace Bracket Matching" });
  await sim.scrollIntoViewIfNeeded();

  // Step the simulation twice to show elements in the visual stack
  const nextStepBtn = sim.getByRole("button", { name: "Next step" });
  await nextStepBtn.click();
  await page.waitForTimeout(300);
  await nextStepBtn.click();
  await page.waitForTimeout(400);

  await page.screenshot({
    path: resolve(artifactDir, "dsa-visual-stack-live.png"),
  });
  console.log("Captured dsa-visual-stack-live.png");

  // 2. Screenshot of the Code Challenge running and succeeding
  const debugChallenge = page.getByRole("region", { name: "Repair an Incomplete Termination Check" });
  await debugChallenge.scrollIntoViewIfNeeded();

  // Click "Run example"
  const runBtn = debugChallenge.getByRole("button", { name: "Run example" });
  await runBtn.click();
  await page.waitForSelector("text=Example run · SUCCEEDED", { timeout: 15000 });

  await page.screenshot({
    path: resolve(artifactDir, "dsa-execution-succeeded.png"),
  });
  console.log("Captured dsa-execution-succeeded.png");

  // 3. Full desktop screenshot
  await page.screenshot({
    path: resolve(artifactDir, "dsa-full-desktop-verified.png"),
    fullPage: true,
  });
  console.log("Captured dsa-full-desktop-verified.png");

  await browser.close();
}

main().catch(console.error).finally(() => process.exit(0));
