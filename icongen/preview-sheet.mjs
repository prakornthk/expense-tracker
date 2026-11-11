import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";

const OUT = "/home/hermes/multica-ws/atlas-works-d4140cca8941/atla-639-dd26f5acaad0/workdir/shots";
mkdirSync(OUT, { recursive: true });

const ASSETS = "/home/hermes/multica-ws/atlas-works-d4140cca8941/atla-639-dd26f5acaad0/workdir/expense-tracker/mobile/assets/images";

const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: -apple-system, "Segoe UI", sans-serif; width: 900px; }
  section { padding: 40px; }
  h2 { font-size: 18px; font-weight: 600; margin-bottom: 24px; }
  .row { display: flex; gap: 32px; align-items: flex-start; }
  .cell { display: flex; flex-direction: column; align-items: center; gap: 12px; }
  .cell img { border-radius: 22px; }
  .cell .label { font-size: 12px; color: #888; }
  .dark { background: #09090b; color: #f4f4f5; }
  .dark .label { color: #a1a1aa; }
  .light { background: #f5f6f5; color: #111827; }
  .phone { width: 200px; height: 400px; border-radius: 28px; display: flex; align-items: center; justify-content: center; overflow: hidden; }
  .phone.light { background: #f5f6f5; }
  .phone.dark { background: #09090b; }
</style>
</head>
<body>
  <section class="dark">
    <h2>App icon — dark bg + emerald mark</h2>
    <div class="row">
      <div class="cell"><img src="file://${ASSETS}/icon.png" width="180" height="180"><div class="label">iOS app icon</div></div>
      <div class="cell"><div style="width:180px;height:180px;border-radius:22px;overflow:hidden;position:relative;background:#09090b;"><img src="file://${ASSETS}/android-icon-foreground.png" style="position:absolute;inset:0;width:100%;height:100%;object-fit:contain;"></div><div class="label">Android adaptive — foreground</div></div>
      <div class="cell"><img src="file://${ASSETS}/android-icon-monochrome.png" width="180" height="180" style="background:#3f3f46;"><div class="label">Android monochrome</div></div>
    </div>
  </section>
  <section class="light">
    <h2>Splash — light (light-first)</h2>
    <div class="row">
      <div class="cell"><div class="phone light"><img src="file://${ASSETS}/splash-icon-light.png" width="160"></div><div class="label">splash light</div></div>
      <div class="cell"><div class="phone dark"><img src="file://${ASSETS}/splash-icon-dark.png" width="160"></div><div class="label">splash dark</div></div>
    </div>
  </section>
</body>
</html>`;

const file = `${OUT}/icon-preview.html`;
writeFileSync(file, html);

const browser = await chromium.launch({
  env: Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(http|https|all)_proxy$/i.test(k))),
});
const page = await browser.newPage({ viewport: { width: 900, height: 900 }, deviceScaleFactor: 2 });
await page.goto(`file://${file}`);
await page.waitForLoadState("networkidle");
await page.screenshot({ path: `${OUT}/w2-icons-splash.png`, fullPage: true });
console.log("saved w2-icons-splash");
await browser.close();
