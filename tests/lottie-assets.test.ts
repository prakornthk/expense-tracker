import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Guard ไฟล์ Lottie ใน repo — 948 (S1/S2) + 950 (E1 แบตชาร์จ):
 * - ขนาด ≤ 100KB ต่อไฟล์ รวม ≤ ~300KB (ไม่พอง bundle)
 * - ไม่มี text layer (ty=5) — แอปไม่ฝังฟอนต์ในอนิเมชั่น
 * - ไม่มี image asset (p/u/e) — ไฟล์ต้อง vector ล้วน offline ได้
 * - ไฟล์ E1 (battery) ต้องจดที่มา/license ในไฟล์ (AC7 ATLA-950) — original vector
 * ตรวจทั้ง top-level layers และ precomp assets (layers ซ้อน)
 */
const DIR = path.join(process.cwd(), "components", "lottie");
const FILES = [
  "success-light.json",
  "success-dark.json",
  "piggy.json",
  "battery-light.json",
  "battery-dark.json",
];
const PER_FILE_MAX = 100 * 1024;
const TOTAL_MAX = 300 * 1024;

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

describe("ไฟล์ Lottie ใน repo (948 + 950)", () => {
  const files = FILES.map((name) => ({
    name,
    raw: fs.readFileSync(path.join(DIR, name), "utf8"),
    json: JSON.parse(fs.readFileSync(path.join(DIR, name), "utf8")) as LottieJson,
  }));

  it("มีไฟล์ครบทุกไฟล์ที่จอใช้ (S1 สองธีม + S2 idle + E1 แบตชาร์จสองธีม)", () => {
    for (const f of files) {
      expect(f.raw.length, f.name).toBeGreaterThan(0);
      expect(f.json.layers?.length, f.name).toBeGreaterThan(0);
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

  it("ไฟล์แบตชาร์จ (E1, ATLA-950) จดที่มา/license ในไฟล์ — original ทั้งสองธีม", () => {
    for (const name of ["battery-light.json", "battery-dark.json"]) {
      const json = JSON.parse(fs.readFileSync(path.join(DIR, name), "utf8")) as LottieJson;
      expect(json.license, name).toBeDefined();
      expect(json.license?.type, name).toBe("original");
      expect(json.license?.variant, name).toBe(name.includes("dark") ? "dark" : "light");
      expect(String(json.license?.source), name).toContain("hand-authored");
    }
  });
});
