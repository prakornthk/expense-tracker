/**
 * R15 critique ATLA-951 — อัดคลิป + ภาพนิ่งทุกจุดอนิเมชั่น (light + dark)
 * B: submit overlay ใหม่ (จด + EV + reduced-motion) · C: piggy, count-up ทบทวน,
 * ตัวเลข EV สด, แถวประวัติ, สรุปเดือน, nav pulse
 * ใช้: 1) npm run build  2) node scripts/clips-atla-951.mjs
 * คลิป .webm ออกที่ clips-951/ · ภาพนิ่ง .png ออกที่ shots-951/
 */
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync, mkdirSync } from "node:fs";
import { join, extname } from "node:path";
import { chromium } from "playwright";

const OUT = join(process.cwd(), "out");
const PORT = 4179;
const CLIPS = join(process.cwd(), "clips-951");
const SHOTS = join(process.cwd(), "shots-951");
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

/** seed ev_sessions ตรง schema v2 (เลียนแบบ clips-atla-950.mjs) */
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
mkdirSync(SHOTS, { recursive: true });
const browser = await chromium.launch();

/** context ใหม่พร้อมธีม + optional reduced-motion + optional recordVideo */
async function newPage(theme, { reduce = false, record = false } = {}) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    ...(record ? { recordVideo: { dir: CLIPS, size: { width: 390, height: 844 } } } : {}),
  });
  const page = await context.newPage();
  if (reduce) await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript((t) => {
    localStorage.setItem("onboarding.seen", "1");
    localStorage.setItem("theme", t);
  }, theme);
  return { context, page };
}

/** อัดคลิป 1 จุด — เปิด context ใหม่ ทำ action แล้วเซฟ .webm */
async function clip(name, { theme = "light", reduce = false, seed = false, run } = {}) {
  const { context, page } = await newPage(theme, { reduce, record: true });
  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: "networkidle" });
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

/** ภาพนิ่ง 1 จุด */
async function shot(name, path, { theme = "light", reduce = false, seed = false, run } = {}) {
  const { context, page } = await newPage(theme, { reduce });
  await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(900);
  if (seed) {
    await seedSessions(page);
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForTimeout(1100);
  }
  if (run) await run(page);
  await page.screenshot({ path: join(SHOTS, name), fullPage: false });
  await context.close();
  console.log("saved", name);
}

const fillKm = (p, v) => p.fill("#ev-km", v);
const fillAll = async (p, km) => {
  await p.fill("#ev-km", km);
  await p.fill("#ev-wh", "150");
  await p.fill("#ev-price", "4.2");
};
const saveEv = (p) => p.getByRole("button", { name: "บันทึก session" }).click();
const typeEntry = async (p, text) => {
  await p.getByPlaceholder("เช่น 60 กาแฟ").fill(text);
  await p.getByRole("button", { name: "บันทึก", exact: true }).click();
};

for (const theme of ["light", "dark"]) {
  const t = theme === "dark" ? "dark" : "light";

  // B — submit overlay จอ จด: โผล่ → โชว์ยอด/หมวด → ปิดเอง 1.5 วิ
  await clip(`b1-capture-overlay-${theme}`, {
    theme: t,
    run: async (p) => {
      await typeEntry(p, "60 กาแฟ");
      await p.waitForTimeout(2200);
    },
  });

  // B — submit overlay จอ EV: โชว์ kWh/บาท แทน burst เดิม
  await clip(`b2-ev-overlay-${theme}`, {
    theme: t,
    run: async (p) => {
      await page2goto(p, "/ev");
      await fillAll(p, "45.6");
      await saveEv(p);
      await p.waitForTimeout(2200);
    },
  });

  // C2 — กระปุก idle (entrance + วนนุ่ม ๆ) หน้าแรกของ รายการ เมื่อยังไม่มีข้อมูล
  await clip(`c2-piggy-empty-${theme}`, {
    theme: t,
    run: async (p) => {
      await page2goto(p, "/list");
      await p.waitForTimeout(2400);
    },
  });

  // C3 — count-up ทบทวน: วง progress + ตัวเลขนับขึ้นตอนเข้าหน้า
  await clip(`c3-countup-review-${theme}`, {
    theme: t,
    run: async (p) => {
      await page2goto(p, "/review");
      await p.waitForTimeout(1800);
    },
  });

  // C5 — ตัวเลขคำนวณสด fade/slide ตอนแก้ input
  await clip(`c5-live-numbers-${theme}`, {
    theme: t,
    run: async (p) => {
      await page2goto(p, "/ev");
      await fillAll(p, "45.6");
      await p.waitForTimeout(800);
      await fillKm(p, "88.2");
      await p.waitForTimeout(800);
    },
  });

  // C6 — แถวประวัติวิ่งเข้า stagger + ลบแล้วหุบออก
  await clip(`c6-rows-${theme}`, {
    theme: t,
    seed: true,
    run: async (p) => {
      await page2goto(p, "/ev");
      await p.waitForTimeout(1200);
      await p.click('button[aria-label="ลบ session นี้"] >> nth=0');
      await p.getByRole("button", { name: "ยืนยันลบ" }).click();
      await p.waitForTimeout(1200);
    },
  });

  // C7 — สรุปเดือน count-up ตอนสลับเดือน
  await clip(`c7-month-countup-${theme}`, {
    theme: t,
    seed: true,
    run: async (p) => {
      await page2goto(p, "/ev");
      await p.getByText("สรุปค่าเติมไฟเดือน").scrollIntoViewIfNeeded();
      await p.waitForTimeout(400);
      await p.click('button[aria-label="เดือนก่อนหน้า"]');
      await p.waitForTimeout(1400);
      await p.click('button[aria-label="เดือนถัดไป"]');
      await p.waitForTimeout(1400);
    },
  });

  // C8 — ไอคอน EV ใน bottom nav pulse ตอนบันทึก
  await clip(`c8-nav-pulse-${theme}`, {
    theme: t,
    seed: true,
    run: async (p) => {
      await page2goto(p, "/ev");
      await fillAll(p, "45.6");
      await saveEv(p);
      await p.waitForTimeout(1800);
    },
  });
}

/** หน้า /ev หลัง context เปิดที่ / — helper เปลี่ยน route ฝั่ง client (SPA nav ของ export) */
async function page2goto(page, path) {
  await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(500);
}

// ---- ภาพนิ่งสำหรับ critique (ทุกจุด light + dark + empty + reduced-motion) ----
await shot("home-light.png", "/", { theme: "light" });
await shot("home-dark.png", "/", { theme: "dark" });
await shot("ev-data-light.png", "/ev", { theme: "light", seed: true });
await shot("ev-data-dark.png", "/ev", { theme: "dark", seed: true });
await shot("ev-empty-light.png", "/ev", { theme: "light" });
await shot("ev-empty-dark.png", "/ev", { theme: "dark" });
await shot("list-piggy-light.png", "/list", { theme: "light" });
await shot("list-piggy-dark.png", "/list", { theme: "dark" });
await shot("review-light.png", "/review", { theme: "light" });
await shot("review-dark.png", "/review", { theme: "dark" });

// overlay ค้างช่วงแสดง (ก่อนปิดเอง)
await shot("overlay-capture-light.png", "/", {
  theme: "light",
  run: (p) => typeEntry(p, "60 กาแฟ").then(() => p.waitForTimeout(600)),
});
await shot("overlay-capture-dark.png", "/", {
  theme: "dark",
  run: (p) => typeEntry(p, "250 ค่ารถ").then(() => p.waitForTimeout(600)),
});
await shot("overlay-ev-light.png", "/ev", {
  theme: "light",
  run: (p) => fillAll(p, "45.6").then(() => saveEv(p)).then(() => p.waitForTimeout(600)),
});
await shot("overlay-ev-dark.png", "/ev", {
  theme: "dark",
  run: (p) => fillAll(p, "88.2").then(() => saveEv(p)).then(() => p.waitForTimeout(600)),
});

// reduced-motion: overlay ยังโผล่ (opacity ล้วน) + ยังปิดเอง
await shot("overlay-capture-reduced.png", "/", {
  theme: "light",
  reduce: true,
  run: (p) => typeEntry(p, "60 กาแฟ").then(() => p.waitForTimeout(500)),
});
await clip("b3-capture-overlay-reduced", {
  theme: "light",
  reduce: true,
  run: async (p) => {
    await typeEntry(p, "60 กาแฟ");
    await p.waitForTimeout(2200);
  },
});

// A — มาสคอต: วงจรครบ empty (หลับขด) → save → charging (สาย+ดาว) → idle หลังปิด overlay
const mascotCycle = (p) =>
  page2goto(p, "/ev").then(() => fillAll(p, "45.6")).then(() => saveEv(p)).then(() => p.waitForTimeout(2600));
await clip("a1-mascot-empty-to-idle-light", { theme: "light", run: mascotCycle });
await clip("a1-mascot-empty-to-idle-dark", { theme: "dark", run: mascotCycle });

// A — มาสคอต charging ชัด ๆ (ปิด overlay ก่อนถ่าย) + reduced-motion นิ่ง
const mascotCharging = (p) =>
  page2goto(p, "/ev")
    .then(() => fillAll(p, "45.6"))
    .then(() => saveEv(p))
    .then(() => p.waitForTimeout(500))
    .then(() => p.mouse.click(195, 60))
    .then(() => p.waitForTimeout(350));
await shot("mascot-charging-light.png", "/ev", { theme: "light", run: mascotCharging });
await shot("mascot-charging-dark.png", "/ev", { theme: "dark", run: mascotCharging });
await shot("mascot-idle-reduced-light.png", "/ev", { theme: "light", seed: true, reduce: true });
await shot("mascot-idle-reduced-dark.png", "/ev", { theme: "dark", seed: true, reduce: true });
await shot("mascot-empty-reduced-light.png", "/ev", { theme: "light", reduce: true });
await shot("mascot-empty-reduced-dark.png", "/ev", { theme: "dark", reduce: true });

await browser.close();
server.close();
console.log("done");
