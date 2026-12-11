/**
 * ฉีดรายการไฟล์ static ที่ hash แล้ว (CSS/JS/font/wasm/icon) ลง sw.js ใน out/
 * หลัง build — เพื่อให้ install precache ครบ และรอบ offline แรกมีสไตล์ครบ
 * รันอัตโนมัติผ่าน npm postbuild
 */
import { readdirSync, statSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

const OUT = join(process.cwd(), "out");
const SW = join(OUT, "sw.js");

function walk(dir) {
  const entries = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) entries.push(...walk(full));
    else entries.push("/" + relative(OUT, full).replaceAll("\\", "/"));
  }
  return entries;
}

// static export คัดลอกไฟล์จาก public/ มาไว้ที่ root ของ out/ แล้ว — เดินทั้ง out/
// (ยกเว้น sw.js ตัวเอง) ครอบคลุม wasm ของ sql.js, icons, manifest และ HTML ของทุกจอ
const assets = walk(OUT).filter((p) => !p.endsWith("/sw.js"));

const START = "// ASSETS-START";
const END = "// ASSETS-END";
let sw = readFileSync(SW, "utf8");
const i = sw.indexOf(START);
const j = sw.indexOf(END);
if (i === -1 || j === -1) throw new Error("ไม่พบ marker ASSETS-START/END ใน out/sw.js");
const injected = `${START}\n${assets.map((a) => `  "${a}",`).join("\n")}\n  `;
sw = sw.slice(0, i) + injected + sw.slice(j);
writeFileSync(SW, sw);
console.log(`injected ${assets.length} assets into out/sw.js`);
