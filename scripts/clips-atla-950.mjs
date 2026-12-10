/**
 * R15 critique ATLA-950 — อัดคลิป micro-interactions ทั้ง 5 จุด (light + dark)
 * E1 แบตชาร์จตอนบันทึก · E2 ตัวเลขสด fade/slide · E3 แถววิ่งเข้า/หุบออก
 * E4 count-up สลับเดือน · E5 ไอคอน EV pulse ใน bottom nav
 * ใช้: 1) npm run build  2) node scripts/clips-atla-950.mjs
 * ไฟล์ .webm ออกที่ clips-950/
 */
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync, mkdirSync } from "node:fs";
import { join, extname } from "node:path";
import { chromium } from "playwright";

const OUT = join(process.cwd(), "out");
const PORT = 4178;
const CLIPS = join(process.cwd(), "clips-950");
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

/** seed ev_sessions ตรง schema v2 (เลียนแบบ screenshot-ev.mjs) */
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
mkdirSync(CLIPS, { recursive: true });
const browser = await chromium.launch();
let n = 0;

/** อัดคลิป 1 จุด — เปิด context ใหม่ (recordVideo) ทำ action แล้วเซฟ .webm */
async function clip(name, { theme = "light", seed = false, run } = {}) {
  n += 1;
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    recordVideo: { dir: CLIPS, size: { width: 390, height: 844 } },
  });
  const page = await context.newPage();
  await page.addInitScript((t) => {
    localStorage.setItem("onboarding.seen", "1");
    localStorage.setItem("theme", t);
  }, theme);
  await page.goto(`http://127.0.0.1:${PORT}/ev`, { waitUntil: "networkidle" });
  await page.waitForTimeout(600);
  if (seed) {
    await seedSessions(page);
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForTimeout(900);
  }
  if (run) await run(page);
  await page.waitForTimeout(400);
  await page.close();
  const video = page.video();
  await context.close();
  await video.saveAs(join(CLIPS, `${name}.webm`));
  console.log("saved", `${name}.webm`);
}

const fillKm = (p, v) => p.fill("#ev-km", v);
/** กรอกฟอร์มครบทุกช่อง — validation ผ่านจึงบันทึก/คำนวณสดได้ */
const fillAll = async (p, km) => {
  await p.fill("#ev-km", km);
  await p.fill("#ev-wh", "150");
  await p.fill("#ev-price", "4.2");
};
const save = (p) => p.getByRole("button", { name: "บันทึก session" }).click();

for (const theme of ["light", "dark"]) {
  const t = theme === "dark" ? "dark" : "light";

  // E1 — บันทึกสำเร็จ → Lottie แบตเตอรี่เติมไฟ ~1.5 วิ แล้วกลับฟอร์มปกติ
  await clip(`e1-battery-${theme}`, {
    theme: t,
    run: async (p) => {
      await fillAll(p, "45.6");
      await save(p);
      await p.waitForTimeout(2200);
    },
  });

  // E2 — ตัวเลข kWh/บาท fade/slide ตอน input เปลี่ยน (พิมพ์ 2 ค่า)
  await clip(`e2-live-numbers-${theme}`, {
    theme: t,
    run: async (p) => {
      await fillAll(p, "45.6");
      await p.waitForTimeout(900);
      await fillKm(p, "88.2");
      await p.waitForTimeout(900);
    },
  });

  // E3 — แถวประวัติวิ่งเข้า stagger ตอนโหลด / ลบแล้วหุบออก
  await clip(`e3-rows-${theme}`, {
    theme: t,
    seed: true,
    run: async (p) => {
      await p.reload({ waitUntil: "networkidle" });
      await p.waitForTimeout(1200);
      await p.click('button[aria-label="ลบ session นี้"] >> nth=0');
      await p.getByRole("button", { name: "ยืนยันลบ" }).click();
      await p.waitForTimeout(1200);
    },
  });

  // E4 — ตัวเลขสรุปเดือน count-up ตอนกด ◀ ▶ สลับเดือน (เลื่อนการ์ดสรุปขึ้นมาก่อน)
  await clip(`e4-countup-${theme}`, {
    theme: t,
    seed: true,
    run: async (p) => {
      await p.getByText("สรุปค่าเติมไฟเดือน").scrollIntoViewIfNeeded();
      await p.waitForTimeout(400);
      await p.click('button[aria-label="เดือนก่อนหน้า"]');
      await p.waitForTimeout(1400);
      await p.click('button[aria-label="เดือนถัดไป"]');
      await p.waitForTimeout(1400);
    },
  });

  // E5 — ไอคอน EV ใน bottom nav pulse 1 ครั้งตอนบันทึกสำเร็จ
  await clip(`e5-nav-pulse-${theme}`, {
    theme: t,
    seed: true,
    run: async (p) => {
      await fillAll(p, "45.6");
      await save(p);
      await p.waitForTimeout(1800);
    },
  });
}

await browser.close();
server.close();
console.log("done", n, "clips");
