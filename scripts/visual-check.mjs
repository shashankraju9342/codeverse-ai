import { chromium } from "@playwright/test";
import "dotenv/config";
import { mkdir } from "node:fs/promises";
await mkdir(".local/screenshots", { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto("http://localhost:3000");
console.log(
  "Overflow",
  await page.evaluate(() =>
    [...document.querySelectorAll("body *")]
      .filter((e) => e.getBoundingClientRect().right > innerWidth + 1)
      .map((e) => ({
        tag: e.tagName,
        class: e.className,
        width: e.getBoundingClientRect().width,
        right: e.getBoundingClientRect().right,
      }))
      .slice(0, 20),
  ),
);
await page.locator("h1").waitFor();
await page.screenshot({ path: ".local/screenshots/home-mobile.png", fullPage: true });
await page.setViewportSize({ width: 1440, height: 1000 });
await page.goto("http://localhost:3000");
await page.locator("h1").waitFor();
await page.screenshot({ path: ".local/screenshots/home-desktop.png", fullPage: true });
await page.goto("http://localhost:3000/sign-in");
await page.getByLabel("Email address").fill("student@example.com");
await page.getByLabel("Password", { exact: true }).fill(process.env.DEMO_PASSWORD);
await page.getByRole("button", { name: "Sign in", exact: true }).click();
await page.waitForURL("**/dashboard");
await page.locator("h1").waitFor();
await page.screenshot({ path: ".local/screenshots/dashboard-desktop.png", fullPage: true });
await page.goto("http://localhost:3000/gate/pyq?topic=paging");
await page.getByRole("radio").first().waitFor();
console.log(
  "Radios",
  await page.getByRole("radio").evaluateAll((es) => es.map((e) => e.parentElement.textContent)),
);
await page.locator("h1").waitFor();
await page.screenshot({ path: ".local/screenshots/practice-desktop.png", fullPage: true });
await browser.close();
