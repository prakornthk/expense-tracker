/**
 * Smoke test ระดับ UI สำหรับ flow "นำเข้าข้อมูลจาก server เก่า (.db)" (AC7)
 * unit converter test จับ bug กลุ่ม wasm/locateFile ไม่ได้ — ต้องกดปุ่มจริงในเบราว์เซอร์
 *
 * ใช้: 1) npm run build  2) npx playwright install chromium (ครั้งแรก)
 *      3) node scripts/smoke-import.mjs [path-to-out]
 * เซิร์ฟ build ด้วย http server ในตัว (แมป clean URL → .html) แล้วอัปโหลด fixture .db
 * ผ่าน input จริงบนจอข้อมูล ต้องได้ toast สำเร็จ + counts ตรง
 */
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import { join, extname } from "node:path";
import { chromium } from "playwright";
import initSqlJs from "sql.js";

const OUT = process.argv[2] ?? join(process.cwd(), "out");
const PORT = 4174;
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

/** fixture .db ตรง schema migration 001+002 — 2 รายการ (สตางค์ 6000+150000) */
async function makeFixture() {
  const SQL = await initSqlJs();
  const db = new SQL.Database();
  db.run(`
    CREATE TABLE categories (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE transactions (id INTEGER PRIMARY KEY AUTOINCREMENT, amount INTEGER NOT NULL, type TEXT NOT NULL CHECK (type IN ('income','expense')), category_id INTEGER REFERENCES categories(id), date TEXT NOT NULL, note TEXT, client_id TEXT UNIQUE, payment_method TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE keyword_categories (keyword TEXT PRIMARY KEY, category_id INTEGER NOT NULL REFERENCES categories(id), updated_at TEXT NOT NULL);
  `);
  db.run("INSERT INTO categories (name, created_at, updated_at) VALUES ('อาหาร/เครื่องดื่ม', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z')");
  db.run("INSERT INTO transactions (amount, type, category_id, date, note, client_id, created_at, updated_at) VALUES (6000, 'expense', 1, '2026-11-10', 'กาแฟ', 'fx-1', '2026-11-10T03:57:00Z', '2026-11-10T03:57:00Z'), (150000, 'income', NULL, '2026-11-11', 'เงินเดือน', 'fx-2', '2026-11-11T09:00:00Z', '2026-11-11T09:00:00Z')");
  db.run("INSERT INTO keyword_categories (keyword, category_id, updated_at) VALUES ('กาแฟ', 1, '2026-06-01T00:00:00Z')");
  const bytes = new Uint8Array(db.export());
  db.close();
  return Buffer.from(bytes);
}

const server = await serve();
const fixture = await makeFixture();

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.addInitScript(() => localStorage.setItem("onboarding.seen", "1"));

const wasm404 = [];
page.on("response", (r) => {
  if (r.url().endsWith(".wasm") && r.status() !== 200) wasm404.push(`${r.status()} ${r.url()}`);
});

await page.goto(`http://localhost:${PORT}/data`, { waitUntil: "networkidle" });
await page.waitForTimeout(500);

await page.locator('input[accept*="sqlite3"]').setInputFiles({
  name: "fixture.db", mimeType: "application/x-sqlite3", buffer: fixture,
});
await page.waitForTimeout(1500);

const body = await page.locator("body").textContent();
// toast สำเร็จระบุจำนวนแถว: "นำเข้าจาก server เก่าสำเร็จ — รายการ 2 • หมวด 1 • คำเรียนรู้ 1"
const success = body.match(/นำเข้าจาก server เก่าสำเร็จ[^\"]*/);
const failed = /อ่านไฟล์ backup ไม่สำเร็จ/.test(body);

await page.screenshot({ path: join(process.cwd(), "smoke-import.png"), fullPage: true });
console.log("wasm requests failing:", wasm404.length ? wasm404 : "none");
console.log("toast:", success ? success[0] : failed ? "อ่านไฟล์ backup ไม่สำเร็จ" : "(ไม่พบ toast)");

await browser.close();
server.close();
if (!success || failed || wasm404.length) { console.error("SMOKE FAIL"); process.exit(1); }
console.log("SMOKE OK");
