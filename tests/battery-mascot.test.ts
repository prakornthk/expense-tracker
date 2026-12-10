import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Guard มาสคอตแบตเตอรี่ 3 สต็อต (ATLA-951 ส่วน A — Concept B ชีต flat-vector รอบ 2,
 * มติเจ้าของ 2026-12-10 21:58 แทนรอบแรก):
 * - ประจำจอ EV ตลอด (ช่องสูงคงที่ ไม่ดัน layout ไม่บังฟอร์ม/ประวัติ)
 * - SVG + Framer Motion ขยับด้วย transform/scale/rotate/opacity ล้วน — ไม่มี path-morph
 * - ตามชีตรอบ 2: ไม่มี gradient ไม่มีเงา (ellipse)
 * - charging เล่นเมื่อบันทึกสำเร็จ ~1.5 วิ แล้วกลับ idle — reduced-motion ข้าม
 * - empty (ประวัติว่าง นอนตะแคง zzz) แทน empty state เดิมของประวัติ — บล็อกเดิมถูกลบ
 * - palette ตามชีตรอบ 2 · ไม่มี emoji (R14)
 */
const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{2190}-\u{21FF}\u{2B00}-\u{2BFF}]/u;
const ALLOWED_KEYS = ["rotate", "scale", "opacity", "x", "y", "scaleY"];

describe("มาสคอตแบตเตอรี่ (ATLA-951 ส่วน A — Concept B รอบ 2)", () => {
  const mascot = read("components/battery-mascot.tsx");
  const ev = read("app/ev/page.tsx");

  it("มี 3 สต็อตครบ idle / charging / empty", () => {
    expect(mascot).toContain('"idle"');
    expect(mascot).toContain('"charging"');
    expect(mascot).toContain('"empty"');
    expect(mascot).toContain("IdlePose");
    expect(mascot).toContain("ChargingPose");
    expect(mascot).toContain("EmptyPose");
  });

  it("ประจำจอ EV ตลอด — ช่องสูงคงที่ (ไม่กระโดด layout)", () => {
    expect(ev).toContain("BatteryMascot");
    expect(ev).toMatch(/h-\[184px\]/);
    expect(ev).toMatch(/charging \? "charging" : sessions\.length === 0 \? "empty" : "idle"/);
  });

  it("ขยับด้วย transform/scale/rotate/opacity ล้วน — ไม่มี path-morph", () => {
    const animates = [...mascot.matchAll(/animate: \{([^}]*)\}/g)].map((m) => m[1]);
    expect(animates.length).toBeGreaterThan(0);
    for (const body of animates) {
      const keys = [...body.matchAll(/(\w+):/g)].map((m) => m[1]);
      for (const key of keys) expect(ALLOWED_KEYS).toContain(key);
    }
    expect(mascot).not.toMatch(/animate: \{[^}]*\bd:\s/);
    expect(mascot).not.toMatch(/animate: \{[^}]*\bwidth|\bheight:/);
  });

  it("ตามชีต flat-vector รอบ 2 — ไม่มี gradient และไม่มีเงา (ellipse)", () => {
    expect(mascot).not.toMatch(/LinearGradient|RadialGradient|filter=/);
    expect(mascot).not.toMatch(/<ellipse/);
  });

  it("charging เล่นเมื่อบันทึกสำเร็จ ~1.5 วิ — reduced-motion ข้ามทั้งกลไกและตัวมาสคอต", () => {
    expect(ev).toMatch(/if \(!reduce\) \{\s*\n\s*setCharging\(true\)/);
    expect(ev).toMatch(/setTimeout\(\(\) => setCharging\(false\), 1500\)/);
    expect(mascot).toMatch(/reduce && mode === "charging" \? "idle" : mode/);
  });

  it("empty แทน empty state เดิมของประวัติ — บล็อกไอคอนวงกลมเดิมถูกลบ", () => {
    expect(ev).toContain("ยังไม่มีรายการเติมไฟ");
    expect(ev).not.toMatch(/size-24/);
    expect(ev).toMatch(/sessions\.length > 0 \?/);
  });

  it("palette ตามชีตรอบ 2 — เดิมทั้ง light/dark", () => {
    for (const hex of ["#047857", "#34d399", "#064e3b", "#ecfdf5", "#111827"]) {
      expect(mascot).toContain(hex);
    }
  });

  it("ไม่มี emoji ในมาสคอต (R14)", () => {
    expect(mascot).not.toMatch(EMOJI);
  });
});
