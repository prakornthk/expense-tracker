import { describe, expect, it } from "vitest";

import {
  categoryVisuals,
  getPalette,
  paletteDark,
  paletteLight,
  radius,
} from "./palette";

// ตาราง hex อ้างอิงทางการของตัวแปร B — bright + emerald (มติเจ้าของ 2026-11-11, Mika ส่งบน ATLA-639)
const officialLight = {
  background: "#f5f6f5",
  card: "#ffffff",
  cardForeground: "#111827",
  border: "#e4e7e5",
  foreground: "#111827",
  mutedForeground: "#6b7280",
  primary: "#059669",
  primaryForeground: "#ffffff",
  accentSoft: "#d1fae5",
  income: "#059669",
  cardShadow: "0 1px 2px 0 rgba(17, 24, 39, 0.05), 0 4px 16px 0 rgba(17, 24, 39, 0.05)",
} as const;

const officialDark = {
  background: "#09090b",
  card: "#18181b",
  cardForeground: "#f4f4f5",
  border: "#27272a",
  foreground: "#f4f4f5",
  mutedForeground: "#a1a1aa",
  primary: "#34d399",
  primaryForeground: "#022c22",
  accentSoft: "rgba(52, 211, 153, 0.14)",
  income: "#34d399",
  cardShadow: null,
} as const;

describe("palette — ตัวแปร B bright + emerald ตรงตาราง hex อ้างอิงทางการ (ATLA-639)", () => {
  it("light ตรงตารางทุก token ที่มติกำหนด", () => {
    for (const [name, expected] of Object.entries(officialLight)) {
      expect(paletteLight[name as keyof typeof paletteLight], name).toBe(expected);
    }
  });

  it("dark ตรงตารางทุก token ที่มติกำหนด", () => {
    for (const [name, expected] of Object.entries(officialDark)) {
      expect(paletteDark[name as keyof typeof paletteDark], name).toBe(expected);
    }
  });

  it("focus ring = accent ทึบ 28% (light) / 38% (dark)", () => {
    expect(paletteLight.ring).toBe("rgba(5, 150, 105, 0.28)");
    expect(paletteDark.ring).toBe("rgba(52, 211, 153, 0.38)");
  });

  it("เงาการ์ด E1 = สองเลเยอร์ 0 1px 2px + 0 4px 16px @5% (light), dark ไม่มีเงา", () => {
    expect(paletteLight.cardShadow).toBe(
      "0 1px 2px 0 rgba(17, 24, 39, 0.05), 0 4px 16px 0 rgba(17, 24, 39, 0.05)",
    );
    expect(paletteDark.cardShadow).toBeNull();
  });

  it("getPalette เลือกตามโหมด", () => {
    expect(getPalette("light")).toBe(paletteLight);
    expect(getPalette("dark")).toBe(paletteDark);
  });

  it("วงกลมพาสเทลหมวดคงที่ตามมติ", () => {
    expect(categoryVisuals.food.bg).toBe("rgba(234, 88, 12, 0.14)");
    expect(categoryVisuals.transport.bg).toBe("rgba(37, 99, 235, 0.13)");
    expect(categoryVisuals.shopping.bg).toBe("rgba(147, 51, 234, 0.12)");
    expect(categoryVisuals.bills.bg).toBe("rgba(13, 148, 136, 0.14)");
    expect(categoryVisuals.income.bg).toBe("rgba(22, 163, 74, 0.14)");
  });

  it("สีไอคอน dark ของทุกหมวดสว่างกว่า light (contrast บนพื้นเข้ม)", () => {
    for (const key of Object.keys(categoryVisuals) as (keyof typeof categoryVisuals)[]) {
      const { fg, fgDark } = categoryVisuals[key];
      expect(parseInt(fgDark.slice(1, 3), 16)).toBeGreaterThan(parseInt(fg.slice(1, 3), 16));
    }
  });

  it("มุมโค้ง scale ตายตัว: การ์ด 18 / pill 999", () => {
    expect(radius.card).toBe(18);
    expect(radius.pill).toBe(999);
  });
});
