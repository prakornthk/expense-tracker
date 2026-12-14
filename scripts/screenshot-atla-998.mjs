/**
 * Screenshot critique ATLA-998 — micro-interactions รอบ 2: /review (slide + tick-up + charts
 * + empty month), /list (ลบแถว + undo bar), /ev (save overlay ยิ้ม, mascot cheer/sad, undo bar)
 * ใช้: 1) npm run build  2) npx playwright install chromium (ครั้งแรก)
 *      3) node scripts/screenshot-atla-998.mjs
 * ข้อมูล seed เป็นข้อมูล demo generic เท่านั้น (repo public — ห้ามข้อมูลจริงของเจ้าของ)
 */
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync, mkdirSync } from "node:fs";
import { join, extname } from "node:path";
import { chromium } from "playwright";

const OUT = join(process.cwd(), "out");
const PORT = 4178;
const SHOTS = join(process.cwd(), "shots-998");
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

/** เดือนปัจจุบัน/ย้อนหลังตาม Asia/Bangkok — รูปแบบ YYYY-MM */
function monthOffset(offset) {
  const d = new Date(Date.now() + offset * 30 * 86400_000 + 7 * 3600_000);
  return d.toISOString().slice(0, 7);
}

/** seed หมวด + รายการ demo + ev_sessions ตรง schema v2 — ข้อมูล demo ล้วน */
async function seedDemo(page) {
  await page.evaluate(async (months) => {
    const now = new Date().toISOString();
    const open = indexedDB.open("expense-tracker", 2);
    open.onupgradeneeded = () => {
      const db = open.result;
      if (!db.objectStoreNames.contains("categories"))
        db.createObjectStore("categories", { keyPath: "id", autoIncrement: true }).createIndex("name", "name", { unique: true });
      if (!db.objectStoreNames.contains("transactions"))
        db.createObjectStore("transactions", { keyPath: "id", autoIncrement: true }).createIndex("date", "date");
      if (!db.objectStoreNames.contains("keyword_categories"))
        db.createObjectStore("keyword_categories", { keyPath: "keyword" });
      if (!db.objectStoreNames.contains("settings"))
        db.createObjectStore("settings", { keyPath: "key" });
      if (!db.objectStoreNames.contains("ev_sessions")) {
        const s = db.createObjectStore("ev_sessions", { keyPath: "id", autoIncrement: true });
        s.createIndex("charge_date", "charge_date");
        s.createIndex("vehicle_date", ["vehicle_id", "charge_date"]);
      }
    };
    const db = await new Promise((res, rej) => { open.onsuccess = () => res(open.result); open.onerror = () => rej(open.error); });
    const put = (store, value) =>
      new Promise((res, rej) => { const r = store.put(value); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const tx = db.transaction(["categories", "transactions", "ev_sessions", "settings"], "readwrite");
    const cats = tx.objectStore("categories");
    const txs = tx.objectStore("transactions");
    const evs = tx.objectStore("ev_sessions");
    const settings = tx.objectStore("settings");
    const names = ["อาหาร/เครื่องดื่ม", "เดินทาง", "บิล/ค่าสาธารณูปโภค", "ช้อปปิ้ง", "สุขภาพ", "บันเทิง", "ลงทุน", "อื่นๆ"];
    const catCount = await new Promise((res) => { const r = cats.count(); r.onsuccess = () => res(r.result); });
    if (catCount === 0) {
      for (const n of names) await put(cats, { name: n, created_at: now, updated_at: now });
    }
    const [m0, m1] = months;
    const rows = [
      { type: "income", category_id: 8, amount: 25000, date: `${m0}-01`, note: "Demo เงินเดือน", client_id: crypto.randomUUID() },
      { type: "expense", category_id: 1, amount: 85, date: `${m0}-02`, note: "Demo ข้าวมันไก่", client_id: crypto.randomUUID() },
      { type: "expense", category_id: 1, amount: 85, date: `${m0}-02`, note: "Demo ข้าวมันไก่", client_id: crypto.randomUUID() },
      { type: "expense", category_id: 2, amount: 45, date: `${m0}-03`, note: null, client_id: crypto.randomUUID() },
      { type: "expense", category_id: 3, amount: 1234, date: `${m0}-05`, note: "Demo ค่าไฟ", client_id: crypto.randomUUID() },
      { type: "expense", category_id: 6, amount: 300, date: `${m0}-07`, note: "Demo หนัง", client_id: crypto.randomUUID() },
      { type: "income", category_id: null, amount: 500, date: `${m0}-08`, note: "Demo ขายของมือสอง", client_id: crypto.randomUUID() },
      { type: "expense", category_id: 4, amount: 189, date: `${m0}-10`, note: "Demo สบู่ยาสระ", client_id: crypto.randomUUID() },
      { type: "income", category_id: 8, amount: 25000, date: `${m1}-01`, note: "Demo เงินเดือน", client_id: crypto.randomUUID() },
      { type: "expense", category_id: 1, amount: 92, date: `${m1}-04`, note: "Demo ข้าวราดแกง", client_id: crypto.randomUUID() },
      { type: "expense", category_id: 3, amount: 1105, date: `${m1}-06`, note: "Demo ค่าไฟ", client_id: crypto.randomUUID() },
      { type: "expense", category_id: 5, amount: 400, date: `${m1}-12`, note: "Demo ค่ายา", client_id: crypto.randomUUID() },
    ];
    for (const r of rows) await put(txs, { ...r, created_at: `${r.date}T09:30:00.000Z`, updated_at: now });
    const evRows = [
      { vehicle_id: "default", charge_date: `${m0}-01`, km: 120, wh_per_km: 148, price_per_unit: 4.2, kwh: 17.76, cost_baht: 74.59, created_at: now, updated_at: now },
      { vehicle_id: "default", charge_date: `${m0}-05`, km: 85.5, wh_per_km: 152, price_per_unit: 4.2, kwh: 12.996, cost_baht: 54.58, created_at: now, updated_at: now },
      { vehicle_id: "default", charge_date: `${m0}-08`, km: 60, wh_per_km: 145, price_per_unit: 4.87, kwh: 8.7, cost_baht: 42.37, created_at: now, updated_at: now },
    ];
    for (const r of evRows) await put(evs, r);
    await put(settings, { key: "seed.v1", value: "1" });
    await new Promise((res, rej) => { tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); });
    db.close();
  }, [monthOffset(0), monthOffset(-1)]);
}

const server = await serve();
mkdirSync(SHOTS, { recursive: true });

const browser = await chromium.launch();

async function openPage(path, theme) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.addInitScript((t) => {
    localStorage.setItem("onboarding.seen", "1");
    localStorage.setItem("theme", t);
  }, theme);
  await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: "networkidle" });
  await seedDemo(page);
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  return page;
}

// /review — เนื้อหาเดือนปัจจุบัน (MonthSwitcher + tick-up + กราฟวาดเอง + จุดควรตรวจ)
let page = await openPage("/review", "light");
await page.screenshot({ path: join(SHOTS, "998-review-light.png"), fullPage: true });
await page.close();
console.log("saved 998-review-light.png");

page = await openPage("/review", "dark");
await page.screenshot({ path: join(SHOTS, "998-review-dark.png"), fullPage: true });
await page.close();
console.log("saved 998-review-dark.png");

// /review — เดือนที่ว่าง (เลื่อนกลับ 2 เดือน) — empty state piggy-empty
page = await openPage("/review", "light");
await page.click('button[aria-label="เดือนก่อนหน้า"]');
await page.waitForTimeout(500);
await page.click('button[aria-label="เดือนก่อนหน้า"]');
await page.waitForTimeout(800);
await page.screenshot({ path: join(SHOTS, "998-review-light-empty-month.png"), fullPage: true });
await page.close();
console.log("saved 998-review-light-empty-month.png");

// /list — กดลบแถว: ยุบ + undo bar + มาสคอตเศร้า (จอ EV ไม่เกี่ยว — undo bar ล่างจอ)
page = await openPage("/list", "light");
await page.click('button[aria-label^="ลบ"]');
await page.waitForTimeout(400);
await page.screenshot({ path: join(SHOTS, "998-list-light-undo.png") });
await page.close();
console.log("saved 998-list-light-undo.png");

// /ev — บันทึก: save overlay ยิ้ม (จุดที่ 1) + mascot charging แล้ว cheer (จุดที่ 3)
page = await openPage("/ev", "light");
await page.fill("#ev-km", "45.6");
await page.fill("#ev-wh", "150");
await page.fill("#ev-price", "4.2");
await page.getByRole("button", { name: "บันทึก session" }).click();
await page.waitForTimeout(550);
await page.screenshot({ path: join(SHOTS, "998-ev-light-save-smile.png") });
await page.waitForTimeout(1250); // ~1.8s หลังบันทึก — overlay ปิดแล้ว mascot อยู่ช่วง cheer 0.9s
await page.screenshot({ path: join(SHOTS, "998-ev-light-cheer.png") });
await page.close();
console.log("saved 998-ev-light-save-smile.png + 998-ev-light-cheer.png");

// /ev — กดลบแถวประวัติ: mascot เศร้าแวบ ≤ 0.6s (จุดที่ 2) + undo bar ค้าง 5s ก่อนลบจริง
page = await openPage("/ev", "light");
await page.click('button[aria-label="ลบ session นี้"]');
await page.waitForTimeout(250);
await page.evaluate(() => window.scrollTo(0, 0));
await page.waitForTimeout(150);
await page.screenshot({ path: join(SHOTS, "998-ev-light-sad.png") });
await page.waitForTimeout(500);
await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
await page.waitForTimeout(250);
await page.screenshot({ path: join(SHOTS, "998-ev-light-delete-undo.png") });
await page.close();
console.log("saved 998-ev-light-sad.png + 998-ev-light-delete-undo.png");

// ---------- dark set (รีวิว QA: critique ต้องมี dark ครบ /list + /ev อย่างน้อยอย่างละ 1) ----------

// /list dark — กดลบแถว: ยุบ + undo bar
page = await openPage("/list", "dark");
await page.click('button[aria-label^="ลบ"]');
await page.waitForTimeout(400);
await page.screenshot({ path: join(SHOTS, "998-list-dark-undo.png") });
await page.close();
console.log("saved 998-list-dark-undo.png");

// /ev dark — บันทึก: save overlay ยิ้ม + mascot charging ต่อ cheer; แล้วลบแถว: sad + undo bar
page = await openPage("/ev", "dark");
await page.fill("#ev-km", "45.6");
await page.fill("#ev-wh", "150");
await page.fill("#ev-price", "4.2");
await page.getByRole("button", { name: "บันทึก session" }).click();
await page.waitForTimeout(550);
await page.screenshot({ path: join(SHOTS, "998-ev-dark-save-smile.png") });
await page.waitForTimeout(1250); // ~1.8s — mascot อยู่ช่วง cheer 0.9s
await page.screenshot({ path: join(SHOTS, "998-ev-dark-cheer.png") });
await page.waitForTimeout(700); // ให้ cheer จบก่อน (~2.5s > 2.4s) — ไม่งั้น sad ถูก cheer บัง
await page.click('button[aria-label="ลบ session นี้"]');
await page.waitForTimeout(250);
await page.evaluate(() => window.scrollTo(0, 0));
await page.waitForTimeout(150);
await page.screenshot({ path: join(SHOTS, "998-ev-dark-sad.png") });
await page.waitForTimeout(500);
await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
await page.waitForTimeout(250);
await page.screenshot({ path: join(SHOTS, "998-ev-dark-delete-undo.png") });
await page.close();
console.log("saved 998-ev-dark-save-smile.png + 998-ev-dark-cheer.png + 998-ev-dark-sad.png + 998-ev-dark-delete-undo.png");

await browser.close();
server.close();
