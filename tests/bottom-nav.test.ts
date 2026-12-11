import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Guard bottom nav — ระบบนำทางหลักตัวเดียวของแอป (ATLA-887)
 * ตรวจซอร์สโค้ดโดยตรง: 4 tab ครบ, safe-area ล่าง, nav เดี่ยว (ไม่เหลือ nav เดิม),
 * ซ่อนบนจอ onboarding/edit, ไม่มี emoji ในไฟล์จอที่ nav แตะ (R14)
 */
const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{2190}-\u{21FF}\u{2B00}-\u{2BFF}]/u;

describe("bottom nav (ATLA-887)", () => {
  const nav = read("components/bottom-nav.tsx");

  it("มีครบ 5 tab เรียง จด · รายการ · ทบทวน · ข้อมูล · EV — ไอคอน lucide เท่านั้น", () => {
    const labels = [...nav.matchAll(/label: "([^"]+)"/g)].map((m) => m[1]);
    expect(labels).toEqual(["จด", "รายการ", "ทบทวน", "ข้อมูล", "EV"]);
    expect(nav).toContain('from "lucide-react"');
    expect(nav).not.toMatch(EMOJI);
  });

  it("บาร์เคารพ env(safe-area-inset-bottom) คู่กับ viewport-fit=cover ใน layout", () => {
    expect(read("app/globals.css")).toMatch(
      /\.bottom-nav\s*\{[^}]*padding-bottom:\s*max\(env\(safe-area-inset-bottom\),/
    );
    const layout = read("app/layout.tsx");
    expect(layout).toContain('viewportFit: "cover"');
    expect(layout).toContain("<BottomNav");
  });

  it("nav เดี่ยว — ไม่เหลือ nav เดิม/ลิงก์นำทางซ้ำซ้อนในทุกจอแท็บ", () => {
    const home = read("app/page.tsx");
    expect(home).not.toContain("HeaderIconButton");
    expect(home).not.toMatch(/href="\/(list|data|review)"/);

    const list = read("app/list/page.tsx");
    expect(list).not.toMatch(/href="\/(review|data)"/);
    expect(list).not.toContain('aria-label="ย้อนกลับ"');
    expect(list).not.toContain('href="/"');

    const review = read("app/review/page.tsx");
    expect(review).not.toContain('aria-label="ย้อนกลับ"');
    expect(review).not.toMatch(/href="\/list"/);

    const data = read("app/data/page.tsx");
    expect(data).not.toContain('aria-label="ย้อนกลับ"');
    expect(data).not.toMatch(/href="\//);

    const ev = read("app/ev/page.tsx");
    expect(ev).not.toContain('aria-label="ย้อนกลับ"');
    expect(ev).not.toMatch(/href="\//);
  });

  it("ซ่อนบนจอ onboarding (ไม่อยู่ใน nav) และ edit (มี flow ปิดของตัวเอง)", () => {
    expect(nav).toContain('"/onboarding"');
    expect(nav).toContain('"/edit"');
  });

  it("ไม่มี emoji ในทุกไฟล์จอที่ nav แตะ (R14)", () => {
    for (const file of [
      "app/page.tsx",
      "app/list/page.tsx",
      "app/review/page.tsx",
      "app/data/page.tsx",
      "app/ev/page.tsx",
      "components/bottom-nav.tsx",
      "app/layout.tsx",
    ]) {
      expect(read(file), file).not.toMatch(EMOJI);
    }
  });
});
