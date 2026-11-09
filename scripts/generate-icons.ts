/**
 * สร้างไอคอน PWA (PNG) จากพาเลตต์ Aurora — ไล่เฉดม่วง-น้ำเงิน-เขียว + สัญลักษณ์ +
 * เขียนด้วย pure Node (zlib) ไม่พึ่ง dependencies ภายนอก
 * รัน: npx tsx scripts/generate-icons.ts
 */
import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const typeBuf = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])));
  return Buffer.concat([len, typeBuf, data, crc]);
}

function encodePng(size: number, pixels: Uint8Array): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0; // filter none
    Buffer.from(pixels.buffer, y * size * 4, size * 4).copy(
      raw,
      y * (size * 4 + 1) + 1
    );
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", new Uint8Array(0)),
  ]);
}

// oklch → srgb (Aurora: ม่วง → น้ำเงิน → เขียว ตามแนวทแยง)
function oklchToRgb(L: number, C: number, Hdeg: number): [number, number, number] {
  const h = (Hdeg * Math.PI) / 180;
  const a = C * Math.cos(h);
  const b = C * Math.sin(h);
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ ** 3, m = m_ ** 3, s = s_ ** 3;
  const toGamma = (v: number) => {
    const c = v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
    return Math.round(Math.min(255, Math.max(0, c * 255)));
  };
  return [
    toGamma(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    toGamma(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    toGamma(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

const GRADIENT_STOPS: { pos: number; rgb: [number, number, number] }[] = [
  { pos: 0, rgb: oklchToRgb(0.52, 0.18, 300) },
  { pos: 0.42, rgb: oklchToRgb(0.5, 0.17, 262) },
  { pos: 0.68, rgb: oklchToRgb(0.55, 0.13, 215) },
  { pos: 1, rgb: oklchToRgb(0.6, 0.14, 172) },
];

function gradientAt(t: number): [number, number, number] {
  const clamped = Math.min(1, Math.max(0, t));
  for (let i = 0; i < GRADIENT_STOPS.length - 1; i++) {
    const a = GRADIENT_STOPS[i];
    const b = GRADIENT_STOPS[i + 1];
    if (clamped >= a.pos && clamped <= b.pos) {
      const f = (clamped - a.pos) / (b.pos - a.pos);
      return [
        Math.round(a.rgb[0] + (b.rgb[0] - a.rgb[0]) * f),
        Math.round(a.rgb[1] + (b.rgb[1] - a.rgb[1]) * f),
        Math.round(a.rgb[2] + (b.rgb[2] - a.rgb[2]) * f),
      ];
    }
  }
  return GRADIENT_STOPS[GRADIENT_STOPS.length - 1].rgb;
}

/** ไอคอน: ไล่เฉด aurora + วงกลมขาวโปร่ง + เครื่องหมายบวก (โมทีฟจดด่วน/FAB) */
function drawIcon(size: number, maskable: boolean): Uint8Array {
  const px = new Uint8Array(size * size * 4);
  const diag = (x: number, y: number) => (x + y) / (2 * size);
  // maskable: เนื้อหาอยู่ใน safe zone 80%; icon ปกติ: ใหญ่กว่าเล็กน้อย
  const contentScale = maskable ? 0.6 : 0.72;
  const r = (size * contentScale) / 2;
  const cx = size / 2;
  const cy = size / 2;
  const plusArmW = r * 0.32;
  const plusArmL = r * 0.62;
  const circleR = r;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const [cr, cg, cb] = gradientAt(diag(x, y));
      px[idx] = cr;
      px[idx + 1] = cg;
      px[idx + 2] = cb;
      px[idx + 3] = 255;
      // เครื่องหมายบวก (ขาว) — แนวตั้ง + แนวนอน
      const dx = x - cx;
      const dy = y - cy;
      const inPlus =
        (Math.abs(dx) <= plusArmW && Math.abs(dy) <= plusArmL) ||
        (Math.abs(dy) <= plusArmW && Math.abs(dx) <= plusArmL);
      const outside = Math.hypot(dx, dy) > circleR;
      if (inPlus && !outside) {
        px[idx] = 255;
        px[idx + 1] = 255;
        px[idx + 2] = 255;
      }
    }
  }
  return px;
}

const outDir = join(process.cwd(), "public", "icons");
mkdirSync(outDir, { recursive: true });
const icons: [string, number, boolean][] = [
  ["icon-192.png", 192, false],
  ["icon-512.png", 512, false],
  ["icon-maskable-512.png", 512, true],
  ["apple-touch-icon.png", 180, true],
];
for (const [name, size, maskable] of icons) {
  writeFileSync(join(outDir, name), encodePng(size, drawIcon(size, maskable)));
  console.log(`wrote public/icons/${name} (${size}px${maskable ? ", maskable" : ""})`);
}
