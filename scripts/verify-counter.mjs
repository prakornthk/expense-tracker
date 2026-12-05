/**
 * Verify counter ACs ในเบราว์เซอร์ (ATLA-888): AC2 แก้ค่าจอข้อมูล → จอทบทวนเปลี่ยนทันที + persist,
 * AC5 สลับเดือนแล้วตัวนับคงเดิม, AC1 ตัวเลขตามสูตร, AC4 เกินเป้า → 100%/0
 * ใช้: 1) npm run build  2) npx playwright install chromium (ครั้งแรก)  3) node scripts/verify-counter.mjs
 */
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync, mkdirSync } from "node:fs";
import { join, extname } from "node:path";
import { chromium } from "playwright";

const OUT = join(process.cwd(), "out");
const PORT = 4177;
const SHOTS = join(process.cwd(), "shots-counter");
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
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.addInitScript(() => localStorage.setItem("onboarding.seen", "1"));

const fail = (msg) => { console.error("FAIL:", msg); process.exitCode = 1; };
const counterText = async () => (await page.locator('section[aria-label="ตัวนับวันส่วนตัว"]').textContent()) ?? "";

// AC1: default → วันที่ 4 / 0% / คงเหลือ 1,796 (วันนี้กรุงเทพฯ = 2026-12-05)
await page.goto(`http://127.0.0.1:${PORT}/review`, { waitUntil: "networkidle" });
await page.waitForTimeout(1200);
let text = await counterText();
if (!text.includes("วันที่ 4") || !text.includes("0%") || !text.includes("1,796")) fail(`AC1 default: "${text}"`);
else console.log("AC1 OK — default วันที่ 4 / 0% / 1,796");
await page.screenshot({ path: join(SHOTS, "review-light.png"), fullPage: true });

// AC5: สลับเดือน → ตัวนับคงเดิม
await page.getByRole("button", { name: "เดือนถัดไป" }).click();
await page.waitForTimeout(800);
text = await counterText();
if (!text.includes("วันที่ 4")) fail(`AC5 สลับเดือน: "${text}"`);
else console.log("AC5 OK — สลับเดือนแล้วตัวนับยังอยู่ วันที่ 4");

// AC2: แก้เป้าเป็น 8 วันในจอข้อมูล → กลับจอทบทวน 50% คงเหลือ 4 ทันที + persist ข้าม reload
await page.goto(`http://127.0.0.1:${PORT}/data`, { waitUntil: "networkidle" });
await page.waitForTimeout(800);
await page.locator('input[type="number"]').fill("8");
await page.getByRole("button", { name: "บันทึกตัวนับวัน" }).click();
await page.waitForTimeout(600);
await page.goto(`http://127.0.0.1:${PORT}/review`, { waitUntil: "networkidle" });
await page.waitForTimeout(1200);
text = await counterText();
if (!text.includes("50%") || !text.includes("เหลืออีก 4")) fail(`AC2 หลังแก้: "${text}"`);
else console.log("AC2 OK — แก้เป้า 8 → 50% / เหลือ 4");
await page.screenshot({ path: join(SHOTS, "review-50-light.png"), fullPage: true });

await page.reload({ waitUntil: "networkidle" });
await page.waitForTimeout(1200);
text = await counterText();
if (!text.includes("50%")) fail(`AC2 persist: "${text}"`);
else console.log("AC2 OK — persist ข้าม reload");

// AC4: เกินเป้า — เป้า 2 วัน วันที่ 4 → 100% / คงเหลือ 0
await page.goto(`http://127.0.0.1:${PORT}/data`, { waitUntil: "networkidle" });
await page.waitForTimeout(800);
await page.locator('input[type="number"]').fill("2");
await page.getByRole("button", { name: "บันทึกตัวนับวัน" }).click();
await page.waitForTimeout(600);
await page.goto(`http://127.0.0.1:${PORT}/review`, { waitUntil: "networkidle" });
await page.waitForTimeout(1200);
text = await counterText();
if (!text.includes("100%") || !text.includes("เหลืออีก 0")) fail(`AC4 เกินเป้า: "${text}"`);
else console.log("AC4 OK — เป้า 2 → 100% / เหลือ 0");

// AC2 ย้อนกลับ: แก้วันเริ่มเป็น 2026-11-05 เป้า 1,800 → วันที่ 31
await page.goto(`http://127.0.0.1:${PORT}/data`, { waitUntil: "networkidle" });
await page.waitForTimeout(800);
await page.locator('input[type="number"]').fill("1800");
await page.locator('input[type="date"]').fill("2026-11-05");
await page.getByRole("button", { name: "บันทึกตัวนับวัน" }).click();
await page.waitForTimeout(600);
await page.goto(`http://127.0.0.1:${PORT}/review`, { waitUntil: "networkidle" });
await page.waitForTimeout(1200);
text = await counterText();
if (!text.includes("วันที่ 31") || !text.includes("1,769")) fail(`AC2 แก้วันเริ่ม: "${text}"`);
else console.log("AC2 OK — แก้วันเริ่ม 2026-11-05 → วันที่ 31 / เหลือ 1,769");

await browser.close();
server.close();
console.log(process.exitCode ? "มี fail" : "ผ่านหมด");
