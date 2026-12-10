/**
 * Screenshot critique ATLA-947 — จอ EV ทุกสถานะ: empty + data (light/dark) +
 * เดือนก่อนหน้า + validation error + dialog ยืนยันลบ + dialog รายละเอียด
 * ใช้: 1) npm run build  2) npx playwright install chromium (ครั้งแรก)
 *      3) node scripts/screenshot-ev.mjs
 */
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync, mkdirSync } from "node:fs";
import { join, extname } from "node:path";
import { chromium } from "playwright";

const OUT = join(process.cwd(), "out");
const PORT = 4177;
const SHOTS = join(process.cwd(), "shots-ev");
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

/** seed ev_sessions ตรง schema v2 — เลียนสถานะหลัง migrate ข้อมูลจริง */
async function seedSessions(page) {
  await page.evaluate(async () => {
    const now = new Date().toISOString();
    const open = indexedDB.open("expense-tracker", 2);
    open.onupgradeneeded = () => {
      const db = open.result;
      if (!db.objectStoreNames.contains("categories"))
        db.createObjectStore("categories", { keyPath: "id", autoIncrement: true }).createIndex("name", "name", { unique: true });
      if (!db.objectStoreNames.contains("transactions"))
        db.createObjectStore("transactions", { keyPath: "id", autoIncrement: true });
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
    await new Promise((res, rej) => {
      const tx = db.transaction("ev_sessions", "readwrite");
      const store = tx.objectStore("ev_sessions");
      const rows = [
        { vehicle_id: "default", charge_date: "2026-12-01", km: 120, wh_per_km: 148, price_per_unit: 4.2, kwh: 17.76, cost_baht: 74.59, created_at: now, updated_at: now },
        { vehicle_id: "default", charge_date: "2026-12-05", km: 85.5, wh_per_km: 152, price_per_unit: 4.2, kwh: 12.996, cost_baht: 54.58, created_at: now, updated_at: now },
        { vehicle_id: "default", charge_date: "2026-12-08", km: 60, wh_per_km: 145, price_per_unit: 4.87, kwh: 8.7, cost_baht: 42.37, created_at: now, updated_at: now },
        { vehicle_id: "default", charge_date: "2026-11-20", km: 200, wh_per_km: 150, price_per_unit: 4.87, kwh: 30, cost_baht: 146.1, created_at: now, updated_at: now },
      ];
      for (const r of rows) store.put(r);
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
    db.close();
  });
}

const server = await serve();
mkdirSync(SHOTS, { recursive: true });

const browser = await chromium.launch();

async function shot(name, { theme = "light", seed = false, actions } = {}) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.addInitScript((t) => {
    localStorage.setItem("onboarding.seen", "1");
    localStorage.setItem("theme", t);
  }, theme);
  await page.goto(`http://127.0.0.1:${PORT}/ev`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1200);
  if (seed) {
    await seedSessions(page);
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForTimeout(1200);
  }
  if (actions) await actions(page);
  await page.screenshot({ path: join(SHOTS, name), fullPage: true });
  await page.close();
  console.log("saved", name);
}

await shot("ev-light-empty.png");
await shot("ev-dark-empty.png", { theme: "dark" });
await shot("ev-light-data.png", { seed: true });
await shot("ev-dark-data.png", { theme: "dark", seed: true });
await shot("ev-light-prev-month.png", {
  seed: true,
  actions: (p) => p.click('button[aria-label="เดือนก่อนหน้า"]'),
});
await shot("ev-light-invalid.png", {
  actions: async (p) => {
    await p.fill("#ev-km", "-5");
    await p.getByRole("button", { name: "บันทึก session" }).click();
    await p.waitForTimeout(300);
  },
});
await shot("ev-light-confirm.png", {
  seed: true,
  actions: async (p) => {
    await p.click('button[aria-label="ลบ session นี้"]');
    await p.waitForTimeout(400);
  },
});
await shot("ev-light-detail.png", {
  seed: true,
  actions: async (p) => {
    await p.click('button[aria-label^="ดูรายละเอียด session"]');
    await p.waitForTimeout(400);
  },
});

await browser.close();
server.close();
