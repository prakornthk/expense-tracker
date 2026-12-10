import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Guard ไฟล์ Lottie ใน repo — ATLA-951 ลบ asset burst/แบตชาร์จที่เลิกใช้แล้ว
 * (submit overlay ใหม่แทนที่) เหลือไฟล์ที่จอยังใช้จริง:
 * - ขนาด ≤ 100KB ต่อไฟล์ รวม ≤ ~300KB (ไม่พอง bundle)
 * - ไม่มี text layer (ty=5) — แอปไม่ฝังฟอนต์ในอนิเมชั่น
 * - ไม่มี image asset (p/u/e) — ไฟล์ต้อง vector ล้วน offline ได้
 * ตรวจทั้ง top-level layers และ precomp assets (layers ซ้อน)
 */
const DIR = path.join(process.cwd(), "components", "lottie");
const FILES = ["piggy.json"];
const PER_FILE_MAX = 100 * 1024;
const TOTAL_MAX = 300 * 1024;
/** ไฟล์ที่ถูกแทนที่ด้วย submit overlay (ATLA-951 B) — ห้ามกลับมาอยู่ใน repo */
const RETIRED = [
  "success-light.json",
  "success-dark.json",
  "battery-light.json",
  "battery-dark.json",
];

type LottieLayer = { ty: number };
type LottieJson = {
  layers?: LottieLayer[];
  assets?: Record<string, unknown>[];
  license?: Record<string, unknown>;
};

function collectLayers(node: unknown, out: LottieLayer[]): void {
  if (Array.isArray(node)) {
    for (const item of node) collectLayers(item, out);
    return;
  }
  if (node && typeof node === "object") {
    const obj = node as Record<string, unknown>;
    if (Array.isArray(obj.layers)) collectLayers(obj.layers, out);
    if (Array.isArray(obj.assets)) collectLayers(obj.assets, out);
    if (typeof obj.ty === "number") out.push(obj as LottieLayer);
  }
}

describe("ไฟล์ Lottie ใน repo (เหลือไฟล์ที่ใช้จริงหลัง ATLA-951)", () => {
  const files = FILES.map((name) => ({
    name,
    raw: fs.readFileSync(path.join(DIR, name), "utf8"),
    json: JSON.parse(fs.readFileSync(path.join(DIR, name), "utf8")) as LottieJson,
  }));

  it("มีไฟล์ครบทุกไฟล์ที่จอใช้ (S2 idle กระปุก)", () => {
    for (const f of files) {
      expect(f.raw.length, f.name).toBeGreaterThan(0);
      expect(f.json.layers?.length, f.name).toBeGreaterThan(0);
    }
  });

  it("asset burst/แบตชาร์จที่เลิกใช้ถูกลบออกจริง — ไม่กลับมา (ATLA-951 B)", () => {
    for (const name of RETIRED) {
      expect(fs.existsSync(path.join(DIR, name)), name).toBe(false);
    }
  });

  it("ขนาด ≤ 100KB ต่อไฟล์ รวม ≤ ~300KB", () => {
    let total = 0;
    for (const f of files) {
      const size = Buffer.byteLength(f.raw);
      total += size;
      expect(size, f.name).toBeLessThanOrEqual(PER_FILE_MAX);
    }
    expect(total).toBeLessThanOrEqual(TOTAL_MAX);
  });

  it("ไม่มี text layer (ty=5) และไม่มี image asset — vector ล้วน", () => {
    for (const f of files) {
      const layers: LottieLayer[] = [];
      collectLayers(f.json, layers);
      for (const layer of layers) {
        expect(layer.ty, `${f.name}: พบ text layer`).not.toBe(5);
      }
      for (const asset of f.json.assets ?? []) {
        expect(asset, `${f.name}: พบ image asset`).not.toHaveProperty("p");
        expect(asset, `${f.name}: พบ image asset`).not.toHaveProperty("u");
        expect(asset, `${f.name}: พบ image asset`).not.toHaveProperty("e");
      }
    }
  });
});
