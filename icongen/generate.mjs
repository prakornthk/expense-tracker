// Generate app icon + splash PNG set from the geometric mark (variant B emerald)
// Run: node generate.mjs ../mobile/assets/images
import { Resvg } from "@resvg/resvg-js";
import fs from "node:fs";
import path from "node:path";

const OUT = process.argv[2] ?? "../mobile/assets/images";

// Mark: filled emerald circle + check (Lucide-style geometry, round caps)
// accent = #34d399 (variant B dark accent), check = #022c22 (accent-fg dark)
function markSvg({ accent, check, scale = 1 }) {
  const s = 1024;
  const r = 292 * scale;
  // Lucide check proportions scaled to the circle
  return `
  <circle cx="${s / 2}" cy="${s / 2}" r="${r}" fill="${accent}"/>
  <path d="M${512 - 120 * scale} ${512 + 16 * scale} l${84 * scale} ${84 * scale} l${156 * scale} ${-172 * scale}"
    fill="none" stroke="${check}" stroke-width="${64 * scale}" stroke-linecap="round" stroke-linejoin="round"/>`;
}

const iconFull = (bg) => `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <rect width="1024" height="1024" fill="${bg}"/>
  ${markSvg({ accent: "#34d399", check: "#022c22" })}
</svg>`;

const adaptiveForeground = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  ${markSvg({ accent: "#34d399", check: "#022c22", scale: 0.66 })}
</svg>`;

const adaptiveBackground = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <rect width="1024" height="1024" fill="#09090b"/>
</svg>`;

const monochrome = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <circle cx="512" cy="512" r="292" fill="#ffffff"/>
  <path d="M392 528l84 84 156-172" fill="none" stroke="#000000" stroke-width="64" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

const splashIconLight = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 1024 1024">
  ${markSvg({ accent: "#059669", check: "#ffffff" })}
</svg>`;

const splashIconDark = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 1024 1024">
  ${markSvg({ accent: "#34d399", check: "#022c22" })}
</svg>`;

const jobs = [
  ["icon.png", iconFull("#09090b")],
  ["favicon.png", iconFull("#09090b")],
  ["android-icon-foreground.png", adaptiveForeground],
  ["android-icon-background.png", adaptiveBackground],
  ["android-icon-monochrome.png", monochrome],
  ["splash-icon-light.png", splashIconLight],
  ["splash-icon-dark.png", splashIconDark],
];

fs.mkdirSync(OUT, { recursive: true });
for (const [name, svg] of jobs) {
  const png = new Resvg(svg, { fitTo: { mode: "original" } }).render().asPng();
  fs.writeFileSync(path.join(OUT, name), png);
  console.log("wrote", name, png.length, "bytes");
}
