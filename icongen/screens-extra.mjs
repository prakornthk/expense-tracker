import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";

const OUT = "/home/hermes/multica-ws/atlas-works-d4140cca8941/atla-639-dd26f5acaad0/workdir/shots";
mkdirSync(OUT, { recursive: true });

const URL = "http://localhost:8081";
const W = 430, H = 932, SCALE = 2;

const browser = await chromium.launch({
  env: Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(http|https|all)_proxy$/i.test(k))),
});

// --- loading skeletons: delay the sqlite wasm so the app sits in skeleton state ---
for (const scheme of ["light", "dark"]) {
  const context = await browser.newContext({
    viewport: { width: W, height: H },
    deviceScaleFactor: SCALE,
    colorScheme: scheme,
  });
  let releaseWasm;
  const gate = new Promise((resolve) => { releaseWasm = resolve; });
  await context.route("**/*.wasm", async (route) => {
    await gate;
    return route.continue();
  });
  const page = await context.newPage();
  await page.goto(URL, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => document.body.innerText.length > 5, { timeout: 30000 });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/w2-${scheme}-index-loading.png` });
  console.log("saved", `w2-${scheme}-index-loading`);

  // to list: onboarding gate must be passed first — skip via ข้าม
  const skip = page.locator('[aria-label="ข้าม"]:visible');
  if (await skip.isVisible().catch(() => false)) {
    await skip.click();
    await page.getByText("จดด่วน").first().waitFor({ timeout: 15000 });
  }
  await page.locator('[aria-label="รายการ"]:visible').first().click();
  await page.waitForTimeout(2000);
  await page.screenshot({ path: `${OUT}/w2-${scheme}-list-loading.png` });
  console.log("saved", `w2-${scheme}-list-loading`);

  releaseWasm();
  await page.waitForTimeout(4000);
  await context.close();
}

// --- error card: submit text without a number on quick entry ---
for (const scheme of ["light", "dark"]) {
  const context = await browser.newContext({
    viewport: { width: W, height: H },
    deviceScaleFactor: SCALE,
    colorScheme: scheme,
  });
  const page = await context.newPage();
  await page.goto(URL, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => document.body.innerText.length > 5, { timeout: 30000 });
  await page.waitForTimeout(1500);
  const skip = page.locator('[aria-label="ข้าม"]:visible');
  if (await skip.isVisible().catch(() => false)) {
    await skip.click();
    await page.getByText("จดด่วน").first().waitFor({ timeout: 15000 });
  }
  await page.waitForTimeout(1200);
  const input = page.locator("input").first();
  await input.fill("กาแฟ");
  await input.press("Enter");
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/w2-${scheme}-index-error.png` });
  console.log("saved", `w2-${scheme}-index-error`);
  await context.close();
}

await browser.close();
console.log("done");
