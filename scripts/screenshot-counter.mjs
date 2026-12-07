/**
 * Screenshot critique ATLA-888 — จอทบทวน light/dark + จอข้อมูล (ฟอร์มแก้ตัวนับวัน)
 * ใช้: 1) npm run build  2) npx playwright install chromium (ครั้งแรก)
 *      3) node scripts/screenshot-counter.mjs
 */
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync, mkdirSync } from "node:fs";
import { join, extname } from "node:path";
import { chromium } from "playwright";

const OUT = join(process.cwd(), "out");
const PORT = 4176;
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

async function shot(path, theme, name, actions) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.addInitScript((t) => {
    localStorage.setItem("onboarding.seen", "1");
    localStorage.setItem("theme", t);
  }, theme);
  await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  if (actions) await actions(page);
  await page.screenshot({ path: join(SHOTS, name), fullPage: true });
  await page.close();
  console.log("saved", name);
}

await shot("/review", "light", "review-light.png");
await shot("/review", "dark", "review-dark.png");
await shot("/data", "light", "data-light.png");

await browser.close();
server.close();
