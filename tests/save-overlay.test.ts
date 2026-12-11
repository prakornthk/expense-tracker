import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Guard submit overlay สไตล์ SweetAlert (ATLA-951 ส่วน B):
 * - แพทเทิร์นเดียวทั้งจอ จด + EV — ทั้งสองจอใช้ SaveConfirmOverlay
 * - แทนที่ burst เดิมสองจุด — ไม่เหลือคอมโพเนนต์/asset ตาย (grep ไม่เหลือ)
 * - หนึ่งเลย์เออร์ feedback ต่อการบันทึกหนึ่งครั้ง — ไม่มี toast.success ซ้อนตอนบันทึก
 * - ข้อมูลที่เซฟประกาศถึง screen reader (role="status" aria-live)
 * - ปิดเอง ~1.5 วิ · reduced-motion โผล่/หาย opacity ล้วน · ไม่มี emoji (R14)
 */
const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{2190}-\u{21FF}\u{2B00}-\u{2BFF}]/u;

describe("submit overlay (ATLA-951 ส่วน B)", () => {
  const overlay = read("components/save-confirm-overlay.tsx");
  const capture = read("components/quick-capture.tsx");
  const ev = read("app/ev/page.tsx");

  it("ทั้งจอ จด และ EV ใช้ SaveConfirmOverlay — แพทเทิร์นเดียว", () => {
    expect(capture).toContain("SaveConfirmOverlay");
    expect(ev).toContain("SaveConfirmOverlay");
    expect(capture).toContain("save-confirm-overlay");
    expect(ev).toContain("save-confirm-overlay");
  });

  it("ไม่เหลือ burst เดิมใน app/components ทั้งหมด", () => {
    for (const src of [capture, ev, overlay]) {
      expect(src).not.toContain("SuccessBurst");
      expect(src).not.toContain("BatteryCharge");
      expect(src).not.toContain("success-burst");
      expect(src).not.toContain("battery-charge");
    }
    expect(fs.existsSync(path.join(process.cwd(), "components/success-burst.tsx"))).toBe(false);
    expect(fs.existsSync(path.join(process.cwd(), "components/battery-charge.tsx"))).toBe(false);
  });

  it("หนึ่งเลย์เออร์ feedback ต่อการบันทึก — ไม่มี toast.success ซ้อนตอนบันทึกสำเร็จ", () => {
    expect(capture).not.toMatch(/toast\.success/);
    expect(ev).not.toMatch(/toast\.success\("(บันทึก|เซฟ)/);
  });

  it("ประกาศถึง screen reader — role=status (aria-live polite) ในตัว overlay", () => {
    expect(overlay).toContain('role="status"');
  });

  it("ปิดเอง ~1.5 วิ และแตะปิดได้ (onClick บน overlay)", () => {
    expect(overlay).toMatch(/AUTO_CLOSE_MS = 1500/);
    expect(overlay).toMatch(/setTimeout/);
    expect(overlay).toMatch(/onClick=\{onDismiss\}/);
  });

  it("reduced-motion: opacity ล้วน ไม่มี scale/translate", () => {
    const reduceBranches = [...overlay.matchAll(/reduce \? \{ opacity[^}]*\} : \{[^}]*\}/g)].map(
      (m) => m[0],
    );
    expect(reduceBranches.length).toBeGreaterThanOrEqual(3);
    for (const branch of reduceBranches) {
      const [reduceSide, normalSide] = branch.split("} : ") as [string, string];
      expect(reduceSide).toContain("opacity");
      expect(reduceSide).not.toMatch(/\bscale\b|\by:/);
      expect(normalSide).toContain("opacity");
    }
  });

  it("content ของทั้งสองจอ memoize เป็น identity ต่อการบันทึก (สัญญาของ overlay)", () => {
    expect(capture).toMatch(/useMemo[\s\S]*SaveConfirmContent/);
    expect(ev).toMatch(/useMemo[\s\S]*SaveConfirmContent/);
  });

  it("ไม่มี emoji ใน overlay (R14) — ไอคอน lucide เท่านั้น", () => {
    expect(overlay).not.toMatch(EMOJI);
    expect(overlay).toContain("lucide-react");
  });
});
