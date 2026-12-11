/**
 * Verify counter ACs ในเบราว์เซอร์ (ATLA-888 + รอบ delta ตัวนับเงิน):
 * AC2 แก้ค่าจอข้อมูล → จอทบทวนเปลี่ยนทันที + persist, AC5 สลับเดือนแล้วตัวนับคงเดิม,
 * AC1 ตัวเลขตามสูตร, AC4 เกินเป้า → 100%/0, delta: วันที่ N = N×เงิน/วัน (default 300), แก้เงิน/วันได้
 * ต้องตรง default generic ใน lib/counter.ts — ห้ามใส่ค่า config จริงของผู้ใช้ในไฟล์นี้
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

// default generic (ต้องตรง lib/counter.ts)
const START = "2026-12-01";
const TARGET = 365;
const DAILY = 300;

// ตัวเลขคาดหวังคำนวณจากวันที่รันจริง (Asia/Bangkok) — สคริปต์ไม่ผูกกับวันตายตัว
const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" });
const days = (from, to) => {
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86_400_000);
};
const pct = (n, target) => Math.min(100, Math.max(0, Math.round((n / target) * 100)));
const th = (n) => "฿" + n.toLocaleString("th-TH");

const server = await serve();
mkdirSync(SHOTS, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.addInitScript(() => localStorage.setItem("onboarding.seen", "1"));

const fail = (msg) => { console.error("FAIL:", msg); process.exitCode = 1; };
const counterText = async () => (await page.locator('section[aria-label="ตัวนับวันส่วนตัว"]').textContent()) ?? "";
const targetInput = () => page.getByRole("spinbutton", { name: "เป้าหมาย (จำนวนวัน)" });
const dailyInput = () => page.getByRole("spinbutton", { name: "เงิน/วัน (บาท)" });
async function saveCounterOnDataPage(fields) {
  await page.goto(`http://127.0.0.1:${PORT}/data`, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  if (fields.target !== undefined) await targetInput().fill(String(fields.target));
  if (fields.daily !== undefined) await dailyInput().fill(String(fields.daily));
  if (fields.start !== undefined) await page.locator('input[type="date"]').fill(fields.start);
  await page.getByRole("button", { name: "บันทึกตัวนับวัน" }).click();
  await page.waitForTimeout(600);
}

const dayN = Math.max(0, days(START, today) + 1);
const money = (n, target, daily) => ({
  paid: n * daily,
  remaining: Math.max(0, target * daily - n * daily),
  total: target * daily,
});

// AC1: default → วันที่ N (จากวันนี้) / % / คงเหลือ + เงินตาราง N×DAILY
await page.goto(`http://127.0.0.1:${PORT}/review`, { waitUntil: "networkidle" });
await page.waitForTimeout(1200);
const m0 = money(dayN, TARGET, DAILY);
let text = await counterText();
if (!text.includes(`วันที่ ${dayN}`) || !text.includes(`${pct(dayN, TARGET)}%`) || !text.includes(`เหลืออีก ${Math.max(0, TARGET - dayN)} วัน`))
  fail(`AC1 default: "${text}"`);
else console.log(`AC1 OK — default วันที่ ${dayN} / ${pct(dayN, TARGET)}% / เหลืออีก ${Math.max(0, TARGET - dayN)} วัน`);
if (!text.includes(th(m0.paid)) || !text.includes(th(m0.remaining)) || !text.includes(th(m0.total)))
  fail(`delta เงิน default: "${text}"`);
else console.log(`delta OK — ${th(m0.paid)} / ${th(m0.remaining)} / ${th(m0.total)} (${dayN}×${DAILY} ตาราง)`);
await page.screenshot({ path: join(SHOTS, "review-light.png"), fullPage: true });

// AC5: สลับเดือน → ตัวนับคงเดิม
await page.getByRole("button", { name: "เดือนถัดไป" }).click();
await page.waitForTimeout(800);
text = await counterText();
if (!text.includes(`วันที่ ${dayN}`)) fail(`AC5 สลับเดือน: "${text}"`);
else console.log(`AC5 OK — สลับเดือนแล้วตัวนับยังอยู่ วันที่ ${dayN}`);

// AC2: แก้เป้าเป็น 8 วัน → pct(dayN,8)%, เงินเปลี่ยนตามตาราง (รวม 8×DAILY)
await saveCounterOnDataPage({ target: 8 });
await page.goto(`http://127.0.0.1:${PORT}/review`, { waitUntil: "networkidle" });
await page.waitForTimeout(1200);
const p8 = pct(dayN, 8);
const left8 = Math.max(0, 8 - dayN);
const m8 = money(dayN, 8, DAILY);
text = await counterText();
if (!text.includes(`${p8}%`) || !text.includes(`เหลืออีก ${left8} วัน`)) fail(`AC2 หลังแก้: "${text}"`);
else console.log(`AC2 OK — แก้เป้า 8 → ${p8}% / เหลือ ${left8} วัน`);
if (!text.includes(th(m8.paid)) || !text.includes(th(m8.total))) fail(`delta เงินเป้า 8: "${text}"`);
else console.log(`delta OK — ${th(m8.paid)} / ยอดรวม ${th(m8.total)} (${dayN}×${DAILY}, 8×${DAILY}) ตามตาราง`);
await page.screenshot({ path: join(SHOTS, "review-50-light.png"), fullPage: true });

await page.reload({ waitUntil: "networkidle" });
await page.waitForTimeout(1200);
text = await counterText();
if (!text.includes(`${p8}%`)) fail(`AC2 persist: "${text}"`);
else console.log("AC2 OK — persist ข้าม reload");

// delta: แก้เงิน/วันเป็น 1,000 (เป้าคง 8 จากขั้นก่อน) → จ่ายแล้ว dayN×1,000 รวม ฿8,000
await saveCounterOnDataPage({ daily: 1000 });
await page.goto(`http://127.0.0.1:${PORT}/review`, { waitUntil: "networkidle" });
await page.waitForTimeout(1200);
const m1k = money(dayN, 8, 1000);
text = await counterText();
if (!text.includes(th(m1k.paid)) || !text.includes(th(m1k.total))) fail(`delta แก้เงิน/วัน: "${text}"`);
else console.log(`delta OK — เงิน/วัน 1,000 → จ่ายแล้ว ${th(m1k.paid)} / ยอดรวม ${th(m1k.total)} + persist`);

// AC4: เกินเป้า — เป้า 2 วัน (dayN ≥ 2) → 100% / เหลือ 0 / เงินเหลือ 0
await saveCounterOnDataPage({ target: 2, daily: DAILY });
await page.goto(`http://127.0.0.1:${PORT}/review`, { waitUntil: "networkidle" });
await page.waitForTimeout(1200);
text = await counterText();
if (!text.includes("100%") || !text.includes("เหลืออีก 0")) fail(`AC4 เกินเป้า: "${text}"`);
else console.log("AC4 OK — เป้า 2 → 100% / เหลือ 0 วัน");
if (!text.includes("฿0")) fail(`AC4 เงินเหลือ 0: "${text}"`);
else console.log("AC4 OK — เงินเหลืออีก ฿0 ไม่ติดลบ");

// AC2 ย้อนกลับ: แก้วันเริ่มเป็น 2026-11-05 (เป้า/เงินกลับค่า default) → วันที่ตามวันรัน / เงิน N×DAILY
await saveCounterOnDataPage({ target: TARGET, daily: DAILY, start: "2026-11-05" });
await page.goto(`http://127.0.0.1:${PORT}/review`, { waitUntil: "networkidle" });
await page.waitForTimeout(1200);
const dayN2 = Math.max(0, days("2026-11-05", today) + 1);
const m2 = money(dayN2, TARGET, DAILY);
text = await counterText();
if (!text.includes(`วันที่ ${dayN2}`) || !text.includes(`เหลืออีก ${Math.max(0, TARGET - dayN2)} วัน`) || !text.includes(th(m2.paid)))
  fail(`AC2 แก้วันเริ่ม: "${text}"`);
else console.log(`AC2 OK — แก้วันเริ่ม 2026-11-05 → วันที่ ${dayN2} / เหลือ ${Math.max(0, TARGET - dayN2)} วัน / จ่ายแล้ว ${th(m2.paid)} (${dayN2}×${DAILY})`);

// คืนค่า default (เป้า TARGET เงิน DAILY วันเริ่ม START) เพื่อช็อตสุดท้ายตรง default
await saveCounterOnDataPage({ target: TARGET, daily: DAILY, start: START });
await page.goto(`http://127.0.0.1:${PORT}/review`, { waitUntil: "networkidle" });
await page.waitForTimeout(1200);

await browser.close();
server.close();
console.log(process.exitCode ? "มี fail" : "ผ่านหมด");
