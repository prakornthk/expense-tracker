import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Guard ลบ + undo bar (ATLA-998 กลุ่ม 3 · ADR-0005 — มติล็อก 2026-12-14):
 * - กดลบจากแถว: ยุบ height+opacity ~0.25s + undo bar โผล่ทันที ค้าง 5s แล้วลบจริง
 * - undo คืนแถวครบทุกช่อง — แถวไม่เคยถูกลบจริงก่อนครบเวลา
 * - ออกจากจอกลางหน้าต่าง = ยกเลิก ไม่ลบจริง (ไม่มีข้อมูลสูญ)
 * - dialog ยืนยันลบ session เดิมถูกลบ · reduce-motion: ไม่มี animation แต่ undo ทำงานครบ
 */
const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{2190}-\u{21FF}\u{2B00}-\u{2BFF}]/u;

describe("ลบ + undo window (ATLA-998 กลุ่ม 3 · ADR-0005)", () => {
  const hook = read("components/undo-delete.ts");
  const bar = read("components/undo-bar.tsx");
  const list = read("app/list/page.tsx");
  const ev = read("app/ev/page.tsx");

  it("หน้าต่าง 5 วินาที — ลบจริงเมื่อครบเวลาเท่านั้น", () => {
    expect(hook).toMatch(/UNDO_WINDOW_MS = 5000/);
    expect(hook).toMatch(/setTimeout\(/);
    expect(hook).toMatch(/entry\.commit\(\)/);
  });

  it("เลิกทำ = ยกเลิกเวลา ไม่ลบจริง · ออกจอ = เคลียร์ timer โดยไม่ commit", () => {
    expect(hook).toMatch(/clearTimeout\(timer\)/);
    expect(hook).toMatch(
      /\(\) => \{\s*\n\s*for \(const timer of timers\.current\.values\(\)\) clearTimeout\(timer\);\s*\n\s*\}/
    );
    expect(hook).not.toMatch(/unmount[\s\S]{0,80}commit/);
  });

  it("undo bar โผล่ทันที + ปุ่มเลิกทำ — role status ประกาศ screen reader", () => {
    expect(bar).toContain('role="status"');
    expect(bar).toContain("เลิกทำ");
    expect(bar).toContain("from \"lucide-react\"");
  });

  it("จอรายการ: แถวยุบ 0.25s แถวอื่น reflow · ลบจริงใน commit เท่านั้น", () => {
    expect(list).toContain("useUndoDelete");
    expect(list).toContain("<UndoBar");
    expect(list).toMatch(/height: 0, opacity: 0/);
    expect(list).toMatch(/duration: reduce \? 0 : 0\.25/);
    const commitIdx = list.indexOf("commit: () => {");
    expect(commitIdx).toBeGreaterThan(-1);
    expect(list.indexOf("deleteTransaction", commitIdx)).toBeGreaterThan(commitIdx);
  });

  it("จอ EV: ลบจากแถว/ดีเทลผ่าน undo window — dialog ยืนยันเดิมถูกลบ (ADR-0005)", () => {
    expect(ev).toContain("useUndoDelete");
    expect(ev).toContain("<UndoBar");
    expect(ev).not.toContain("ลบ session นี้?");
    expect(ev).not.toContain("confirmDelete");
    expect(ev).not.toContain("deleteTarget");
    const commitIdx = ev.indexOf("commit: () => {");
    expect(commitIdx).toBeGreaterThan(-1);
    expect(ev.indexOf("deleteEvSession", commitIdx)).toBeGreaterThan(commitIdx);
  });

  it("reduced-motion: ไม่มี animation ยุบ แต่ undo ยังทำงานครบ", () => {
    expect(list).toMatch(/exit=\{reduce \? undefined :/);
    expect(bar).toMatch(/useReducedMotion/);
  });

  it("เอกสาร ADR-0005 + GLOSSARY อัปเดตตามมติ", () => {
    const adr = read("docs/adr/0005-delete-undo-window.md");
    expect(adr).toContain("ATLA-998");
    expect(read("GLOSSARY.md")).toContain("undo 5 วินาที");
  });

  it("ไม่มี emoji (R14)", () => {
    expect(hook).not.toMatch(EMOJI);
    expect(bar).not.toMatch(EMOJI);
  });
});
