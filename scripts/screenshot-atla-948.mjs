/**
 * Screenshot + video critique ATLA-948 รอบ 2 — S1 ตัวย่อใหม่ + EV (บันทึก/empty/count-up)
 * ใช้: 1) npm run build  2) node scripts/screenshot-atla-948.mjs
 * อัด clip ตอนอนิเมชั่นเล่นจริง light+dark (R15 — ส่ง Mika verify ก่อน gate)
 */
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync, mkdirSync } from "node:fs";
import { join, extname } from "node:path";
import { chromium } from "playwright";

const OUT = join(process.cwd(), "out");
const PORT = 4179;
const SHOTS = join(process.cwd(), "shots-atla-948");
const MIME = {
  ".html": "text/html", ".js": "text/javascript", ".css": "text/css",
  ".wasm": "application/wasm", ".json": "application/json", ".png": "image/png",
  ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml",
};

function serve() {
  const server = createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (p.endsWith("/")) p += "index.html";
    const candidates = [join(OUT, p), join(OUT, p + ".html")];
    const file = candidates.find((c) => existsSync(c) && statSync(c).isFile());
    if (!file) { res.writeHead(404); res.end("not found"); return; }
    res.writeHead(200, { "content-type": MIME[extname(file)] ?? "application/octet-stream" });
    res.end(readFileSync(file));
  });
  return new Promise((resolve) => server.listen(PORT, () => resolve(server)));
}

const server = await serve();
mkdirSync(SHOTS, { recursive: true });

const browser = await chromium.launch();

// กันค้างถาวร — อะไรก็ตามที่ค้างเกิน 200 วิ ฆ้อมทิ้งให้เห็นว่าติดตรงไหน
setTimeout(() => {
  console.error("WATCHDOG: ค้างเกิน 200s — ฆ่าทิ้ง");
  try {
    browser.process()?.kill("SIGKILL");
  } catch {}
  process.exit(3);
}, 200_000);

/**
 * บันทึก clip — context ใหม่ (IndexedDB สด) + recordVideo
 * หมายเหตุ: saveAs รอให้ page ปิดก่อนคัดลอกไฟล์ (docs) และ context.close()
 * ของ environment นี้ค้าง — จึงปิด page ให้เขียนวิดีโอจบ แล้วค่อย saveAs
 * ปิดท้ายด้วย kill ทั้ง browser (จบท้ายไฟล์)
 */
async function clip(name, path, theme, actions) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    recordVideo: { dir: SHOTS, size: { width: 390, height: 844 } },
  });
  const page = await context.newPage();
  await page.addInitScript((t) => {
    localStorage.setItem("onboarding.seen", "1");
    localStorage.setItem("theme", t);
  }, theme);
  await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: "networkidle" });
  await actions(page);
  await page.waitForTimeout(600);
  await page.close();
  await page.video().saveAs(join(SHOTS, `${name}.webm`));
  console.log("clip", name);
}

/** ภาพนิ่ง full-page — context ใหม่ */
async function shot(path, theme, name, actions) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.addInitScript((t) => {
    localStorage.setItem("onboarding.seen", "1");
    localStorage.setItem("theme", t);
  }, theme);
  await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(2200);
  if (actions) await actions(page);
  await page.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true });
  await page.close();
  console.log("shot", name);
}

const SAVE_1 = "60 กาแฟ";
const SAVE_2 = "45 ค่ารถ";

async function saveBurst(page, text) {
  await page.getByLabel("จดรายการบรรทัดเดียว เช่น 60 กาแฟ").fill(text);
  await page.getByRole("button", { name: "บันทึก" }).click();
}

async function saveEv(page) {
  await page.getByLabel("ระยะทาง (กม.)").fill("45.6");
  await page.getByLabel("ประสิทธิภาพ (Wh/km)").fill("150");
  await page.getByLabel("ราคาไฟ (บาท/หน่วย)").fill("4.2");
  await page.getByRole("button", { name: "บันทึก session" }).click();
}

// S1 — จอ จด: เช็คตัวย่อใหม่ (70% + มุมมน) เล่นทุกครั้งที่บันทึก
await clip("s1-save-light", "/", "light", async (page) => {
  await page.getByLabel("จดรายการบรรทัดเดียว เช่น 60 กาแฟ").waitFor();
  await saveBurst(page, SAVE_1);
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(SHOTS, "s1-burst-mid-light.png") });
  await page.waitForTimeout(1600);
  await saveBurst(page, SAVE_2);
  await page.waitForTimeout(1900);
});
await clip("s1-save-dark", "/", "dark", async (page) => {
  await page.getByLabel("จดรายการบรรทัดเดียว เช่น 60 กาแฟ").waitFor();
  await saveBurst(page, SAVE_1);
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(SHOTS, "s1-burst-mid-dark.png") });
  await page.waitForTimeout(1600);
  await saveBurst(page, SAVE_2);
  await page.waitForTimeout(1900);
});

// EV — จอ ค่าเติมไฟ: บันทึก session → burst บนฟอร์ม + count-up สรุปเดือนตามหลัง
await clip("ev-save-light", "/ev", "light", async (page) => {
  await page.getByLabel("ระยะทาง (กม.)").waitFor();
  await saveEv(page);
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(SHOTS, "ev-burst-mid-light.png") });
  await page.waitForTimeout(2800);
});
await clip("ev-save-dark", "/ev", "dark", async (page) => {
  await page.getByLabel("ระยะทาง (กม.)").waitFor();
  await saveEv(page);
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(SHOTS, "ev-burst-mid-dark.png") });
  await page.waitForTimeout(2800);
});

// EV — count-up สรุปเดือน: กดบันทึกแล้วเลื่อนลงสุดทันที ให้ตัวเลขวิ่งอยู่ในเฟรม
// (label ค่าไฟรวมอยู่ใน viewport ครึ่งจระเข้แล้ว scrollIntoViewIfNeeded จึงไม่เลื่อน — ใช้ scrollTo ตรง ๆ)
await clip("ev-count-light", "/ev", "light", async (page) => {
  await page.getByLabel("ระยะทาง (กม.)").waitFor();
  await saveEv(page);
  await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight }));
  await page.waitForTimeout(450);
  await page.screenshot({ path: join(SHOTS, "ev-count-mid-light.png") });
  await page.waitForTimeout(1800);
});
await clip("ev-count-dark", "/ev", "dark", async (page) => {
  await page.getByLabel("ระยะทาง (กม.)").waitFor();
  await saveEv(page);
  await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight }));
  await page.waitForTimeout(450);
  await page.screenshot({ path: join(SHOTS, "ev-count-mid-dark.png") });
  await page.waitForTimeout(1800);
});

// EV — ประวัติว่าง: กระปุก idle วน (state แรกเข้า ยังไม่มี session)
await clip("ev-empty-light", "/ev", "light", async (page) => {
  await page.getByText("ยังไม่มีรายการเติมไฟ").waitFor();
  await page.waitForTimeout(3200);
});
await clip("ev-empty-dark", "/ev", "dark", async (page) => {
  await page.getByText("ยังไม่มีรายการเติมไฟ").waitFor();
  await page.waitForTimeout(3200);
});

// ภาพนิ่งหลังอนิเมชั่นจบ — EV หลังบันทึก (ฟอร์ม/ประวัติ/สรุปเดือนครบ)
await shot("/ev", "light", "ev-after-save-light", async (page) => {
  await saveEv(page);
  await page.waitForTimeout(2800);
});
await shot("/ev", "dark", "ev-after-save-dark", async (page) => {
  await saveEv(page);
  await page.waitForTimeout(2800);
});

// recordVideo ทำ context.close()/browser.close() ค้างใน environment นี้ —
// saveAs คัดลอกไฟล์จนเสร็จแล้ว จึงปิดแบบบังคับได้ไม่กระทบไฟล์
try {
  browser.process()?.kill("SIGKILL");
} catch {}
server.close();
console.log("done ->", SHOTS);
process.exit(0);
