import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Guard ลบ + undo bar (ATLA-998 กลุ่ม 3 · ADR-0005 — มติล็อก 2026-12-14, กลไกปรับตามรีวิว QA):
 * - กดลบจากแถว: ยุบ height+opacity ~0.25s + undo bar โผล่ทันที และ "ลบจริงใน DB ตั้งแต่กด"
 *   — refresh/สลับแท็บ/ปิดเปิดใหม่กลาง window แล้วแถวไม่กลับ (AC กลุ่ม 3)
 * - กดเลิกทำภายใน 5s = คืนแถวเดิมด้วย id เดิมครบทุกช่อง (restore + reload มุมมองล่าสุด)
 * - ครบ 5s = หน้าต่างปิด ไม่มีการเขียนซ้ำ · unmount เคลียร์ timer โดยไม่แตะข้อมูล
 * - dialog ยืนยันลบ session เดิมถูกลบ · reduce-motion: ไม่มี animation แต่ undo ทำงานครบ
 */
const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{2190}-\u{21FF}\u{2B00}-\u{2BFF}]/u;

describe("ลบ + undo window (ATLA-998 กลุ่ม 3 · ADR-0005)", () => {
  const hook = read("components/undo-delete.ts");
  const bar = read("components/undo-bar.tsx");
  const list = read("app/list/page.tsx");
  const ev = read("app/ev/page.tsx");

  it("หน้าต่าง 5 วินาที — ลบจริงตั้งแต่กด (schedule เรียก commit ทันที)", () => {
    expect(hook).toMatch(/UNDO_WINDOW_MS = 5000/);
    expect(hook).toMatch(/setTimeout\(/);
    expect(hook).toMatch(
      /\(entry: UndoEntry\) => \{\s*\n\s*entry\.commit\(\);\s*\n\s*entries\.current\.set\(entry\.id, entry\);/
    );
  });

  it("ครบ 5s = ปิดหน้าต่างเปล่า ๆ — ไม่เขียน DB ซ้ำ · unmount เคลียร์ timer โดยไม่แตะข้อมูล", () => {
    expect(hook).not.toMatch(/setTimeout\(\(\) => \{[\s\S]{0,200}entry\.(commit|undo)/);
    expect(hook).toMatch(/clearTimeout\(timer\)/);
    expect(hook).toMatch(
      /\(\) => \{\s*\n\s*for \(const timer of timers\.current\.values\(\)\) clearTimeout\(timer\);\s*\n\s*\}/
    );
    expect(hook).not.toMatch(/unmount[\s\S]{0,80}commit/);
  });

  it("เลิกทำ = ยกเลิกเวลา แล้วเรียก undo คืนแถวเดิม", () => {
    expect(hook).toMatch(/entry\?\.undo\(\)/);
    expect(hook).toMatch(/clearTimeout\(timer\)/);
  });

  it("undo bar โผล่ทันที + ปุ่มเลิกทำ — role status ประกาศ screen reader", () => {
    expect(bar).toContain('role="status"');
    expect(bar).toContain("เลิกทำ");
    expect(bar).toContain("from \"lucide-react\"");
  });

  it("จอรายการ: ลบจริงใน commit ตั้งแต่กด · เลิกทำ restore แถวเดิมกลับลำดับเดิม", () => {
    expect(list).toContain("useUndoDelete");
    expect(list).toContain("<UndoBar");
    expect(list).toMatch(/height: 0, opacity: 0/);
    expect(list).toMatch(/duration: reduce \? 0 : 0\.25/);
    const commitIdx = list.indexOf("commit: () => {");
    expect(commitIdx).toBeGreaterThan(-1);
    expect(list.indexOf("deleteTransaction", commitIdx)).toBeGreaterThan(commitIdx);
    const undoIdx = list.indexOf("undo: () => {");
    expect(undoIdx).toBeGreaterThan(commitIdx);
    expect(list.indexOf("restoreTransaction", undoIdx)).toBeGreaterThan(undoIdx);
    expect(list).toMatch(/\[\.\.\.cur\.filter\(\(r\) => r\.id !== tx\.id\), tx\]\.sort\(newestFirst\)/);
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
    const undoIdx = ev.indexOf("undo: () => {");
    expect(undoIdx).toBeGreaterThan(commitIdx);
    expect(ev.indexOf("restoreEvSession", undoIdx)).toBeGreaterThan(undoIdx);
    // คืนแถวแล้ว reload มุมมองล่าสุดเสมอ — แม้สลับเดือนระหว่าง window
    expect(ev).toMatch(/monthRef\.current/);
  });

  it("reduced-motion: ไม่มี animation ยุบ แต่ undo ยังทำงานครบ", () => {
    expect(list).toMatch(/exit=\{reduce \? undefined :/);
    expect(bar).toMatch(/useReducedMotion/);
  });

  it("เอกสาร ADR-0005 + GLOSSARY อัปเดตตามมติ", () => {
    const adr = read("docs/adr/0005-delete-undo-window.md");
    expect(adr).toContain("ATLA-998");
    expect(adr).toContain("ลบจริงตั้งแต่กด");
    expect(read("GLOSSARY.md")).toContain("undo 5 วินาที");
  });

  it("ไม่มี emoji (R14)", () => {
    expect(hook).not.toMatch(EMOJI);
    expect(bar).not.toMatch(EMOJI);
  });
});
