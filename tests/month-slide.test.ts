import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Guard สไลด์เลื่อนเดือน (ATLA-998 กลุ่ม 1 — มติล็อก 2026-12-14):
 * - เนื้อหาผูกเดือนสไลด์ 0.3s ease-out ตามทิศปุ่ม + ป้างเดือน morph 0.22s
 * - popLayout ทั้งสองชั้น — กดรัวจบที่เดือนล่าสุดเสมอ
 * - mount แรกไม่เล่น (AnimatePresence initial={false})
 * - prefers-reduced-motion: สลับทันที ไม่ค้างเดือนเก่า ข้อมูลถูกต้อง
 * - ทั้ง /review และ /ev ใช้กลไกเดียวกัน
 */
const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{2190}-\u{21FF}\u{2B00}-\u{2BFF}]/u;

describe("สไลด์เลื่อนเดือน (ATLA-998 กลุ่ม 1)", () => {
  const slide = read("components/month-slide.tsx");
  const review = read("app/review/page.tsx");
  const ev = read("app/ev/page.tsx");

  it("สไลด์ 0.3s + ป้าง morph 0.22s — ease-out", () => {
    expect(slide).toMatch(/SLIDE = \{ duration: 0\.3, ease: "easeOut" as const \}/);
    expect(slide).toMatch(/MORPH = \{ duration: 0\.22, ease: "easeOut" as const \}/);
  });

  it("popLayout ทั้ง label และเนื้อหา — กดรัวจบที่เดือนล่าสุด", () => {
    expect([...slide.matchAll(/mode="popLayout"/g)].length).toBe(2);
    expect(slide).toMatch(/key=\{month\}/);
    expect(slide).toMatch(/key=\{monthKey\}/);
  });

  it("mount แรกไม่เล่นสไลด์ — AnimatePresence initial={false} ทั้งสองชั้น", () => {
    expect([...slide.matchAll(/<AnimatePresence initial=\{false\} mode="popLayout">/g)].length).toBe(2);
  });

  it("reduced-motion: initial=false / exit undefined — สลับทันทีไม่ค้าง", () => {
    expect([...slide.matchAll(/initial=\{reduce \? false :/g)].length).toBe(2);
    expect([...slide.matchAll(/exit=\{reduce \? undefined :/g)].length).toBe(2);
  });

  it("/review และ /ev ใช้ MonthSwitcher + MonthSlide — ทิศตามปุ่ม", () => {
    for (const [name, src] of [["review", review], ["ev", ev]] as const) {
      expect(src, name).toContain("MonthSwitcher");
      expect(src, name).toContain("MonthSlide");
      expect(src, name).toMatch(/setDirection\(delta > 0 \? 1 : -1\)/);
    }
    expect(review).toMatch(/monthKey=\{month\} direction=\{direction\}/);
    expect(ev).toMatch(/monthKey=\{month\} direction=\{direction\}/);
  });

  it("/review ตั้งเดือน sync ก่อนโหลด — กดรัวสะสมจบที่เดือนล่าสุดที่กด (แบบเดียวกับ /ev)", () => {
    expect(review).toMatch(
      /const next = shiftMonth\(month, delta\);\s*\n\s*setDirection\(delta > 0 \? 1 : -1\);\s*\n\s*setMonth\(next\);/
    );
    expect(ev).toMatch(
      /const next = shiftMonth\(month, delta\);\s*\n\s*monthRef\.current = next;\s*\n\s*setMonth\(next\);/
    );
  });

  it("เลื่อนเดือนไม่เล่น grow-in กราฟซ้ำ — วาดครั้งแรกเข้าจอเท่านั้น (กลุ่ม 2)", () => {
    expect(review).toMatch(/chartsDrawn/);
    expect(review).toMatch(/growIn = !chartsDrawn/);
  });

  it("ไม่มี emoji (R14)", () => {
    expect(slide).not.toMatch(EMOJI);
  });
});
