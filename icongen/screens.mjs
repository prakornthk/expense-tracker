import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";

const OUT = "/home/hermes/multica-ws/atlas-works-d4140cca8941/atla-639-dd26f5acaad0/workdir/shots";
mkdirSync(OUT, { recursive: true });

const URL = "http://localhost:8081";
const W = 430, H = 932, SCALE = 2; // 860x1864 @2x

const waitApp = async (page) => {
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => document.body.innerText.length > 5, { timeout: 30000 });
  await page.waitForTimeout(1000);
};

const shot = async (page, name) => {
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  console.log("saved", name);
};

const tap = async (page, label) => {
  const el = page.locator(`[aria-label="${label}"]:visible`).first();
  await el.waitFor({ state: "visible", timeout: 10000 });
  await el.click();
};

const tapText = async (page, text) => {
  const el = page.getByText(text, { exact: true }).first();
  await el.waitFor({ state: "visible", timeout: 10000 });
  await el.click();
};

const run = async () => {
  const browser = await chromium.launch({
    env: Object.fromEntries(
      Object.entries(process.env).filter(([k]) => !/^(http|https|all)_proxy$/i.test(k)),
    ),
  });

  for (const scheme of ["light", "dark"]) {
    const context = await browser.newContext({
      viewport: { width: W, height: H },
      deviceScaleFactor: SCALE,
      colorScheme: scheme,
    });
    const page = await context.newPage();

    // fresh context -> onboarding gate
    await page.goto(URL, { waitUntil: "domcontentloaded" });
    await waitApp(page);
    await page.waitForTimeout(1500);
    await shot(page, `w2-${scheme}-onboarding`);

    // skip onboarding -> index
    await tap(page, "ข้าม");
    await page.getByText("จดด่วน").first().waitFor({ timeout: 15000 });
    await waitApp(page);

    // try to catch loading skeleton (brief) then empty state
    const input = page.locator("input, textarea").first();
    await input.waitFor({ state: "visible", timeout: 20000 });
    await shot(page, `w2-${scheme}-index-empty`);

    // list empty
    await tap(page, "รายการ");
    await waitApp(page);
    await shot(page, `w2-${scheme}-list-empty`);
    await tap(page, "ย้อนกลับ");
    await waitApp(page);

    // seed data via quick entry
    const entries = ["60 กาแฟ", "45 ข้าวราดแกง", "35 BTS ไปทำงาน", "120 ค่าไฟหอ"];
    for (const e of entries) {
      await input.fill(e);
      await input.press("Enter");
      await page.waitForTimeout(900);
    }
    // one income entry (click the pill segment, not the hero label)
    await page.getByRole("tab").filter({ hasText: "รายรับ" }).click();
    await input.fill("1500 ขายของมือสอง");
    await input.press("Enter");
    await page.waitForTimeout(900);
    await page.getByRole("tab").filter({ hasText: "รายจ่าย" }).click();
    await shot(page, `w2-${scheme}-index-data`);

    // saved-checkmark state
    await input.fill("25 ชานม");
    await input.press("Enter");
    await page.waitForTimeout(500);
    await shot(page, `w2-${scheme}-index-saved`);

    // list with data
    await tap(page, "รายการ");
    await waitApp(page);
    await shot(page, `w2-${scheme}-list`);

    // edit modal: tap a row containing ฿
    const row = page.locator('[role="button"]').filter({ hasText: "฿" }).first();
    if (await row.isVisible().catch(() => false)) {
      await row.click();
      await page.waitForTimeout(900);
      await shot(page, `w2-${scheme}-list-edit`);
      await tap(page, "ปิด").catch(() => {});
      await page.waitForTimeout(500);
    }

    // data screen
    await tap(page, "ข้อมูล");
    await waitApp(page);
    await shot(page, `w2-${scheme}-data`);

    await context.close();
  }

  await browser.close();
  console.log("done");
};

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
