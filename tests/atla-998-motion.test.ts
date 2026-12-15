import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Guard micro-interactions รอบ 2 ส่วนที่เหลือ (ATLA-998 — มติล็อก 2026-12-14):
 * กลุ่ม 2 กราฟวาดเอง (วาดเข้าจอครั้งแรก ≤ 0.8s, แกน/label ทันที, สลับเดือนไม่วาดใหม่)
 * กลุ่ม 4 เงิน tick-up ผ่านกลไก count-up.ts ภาษาเดียวกัน 0.45s
 * กลุ่ม 5 empty state ภาษา piggy-empty
 * มาสคอตจุดที่ 1 — ยิ้มใน save overlay ≤ 0.45s
 * กติกาแพลตฟอร์ม — ไม่เพิ่ม dependency, ไม่มี haptics/เสียง, ไม่มี emoji (R14)
 */
const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{2190}-\u{21FF}\u{2B00}-\u{2BFF}]/u;

describe("กราฟวาดเอง + tick-up + empty state (ATLA-998 กลุ่ม 2/4/5)", () => {
  const charts = read("components/review-charts.tsx");
  const summary = read("components/summary-card.tsx");
  const review = read("app/review/page.tsx");
  const overlay = read("components/save-confirm-overlay.tsx");

  it("กลุ่ม 2 — แท่งโต 0.3s + stagger 0.025s (cap 0.5s ทุกจุด = รวม ≤ 0.8s ทุกกราฟ)", () => {
    expect(charts).toMatch(/BAR_GROW = \{ duration: 0\.3, ease: "easeOut" as const \}/);
    expect(charts).toMatch(/BAR_STAGGER = 0\.025/);
    expect(charts).toMatch(/BAR_STAGGER_CAP = 0\.5/);
    // 4 จุด: รายจ่ายตามหมวด + รายวัน + เทียบเดือน (แท่งปัจจุบัน/ก่อนหน้า) — ไม่มีจุด raw i * BAR_STAGGER
    expect([...charts.matchAll(/Math\.min\(i \* BAR_STAGGER, BAR_STAGGER_CAP\)/g)].length).toBe(4);
    expect(charts).not.toMatch(/delay: i \* BAR_STAGGER/);
  });

  it("กลุ่ม 2 — grow-in เฉพาะเข้าจอครั้งแรก · reduce/slide ซ้ำไม่วาดใหม่", () => {
    expect([...charts.matchAll(/initial=\{reduce \|\| !growIn \? false :/g)].length).toBe(4);
    for (const bar of [...charts.matchAll(/initial=\{[^}]*\{ (scaleX|scaleY): 0 \} \}/g)]) {
      expect(["scaleX", "scaleY"]).toContain(bar[1]);
    }
  });

  it("กลุ่ม 4 — ทุกค่าใน summary card นับจาก 0 ผ่าน useCountUp 0.45s ภาษาเดียวกับ day-counter", () => {
    expect(summary).toContain("from \"@/components/count-up\"");
    expect(summary).toMatch(/useCountUp\(value, 0\.45\)/);
    expect(summary).toMatch(/useCountUp\(summary\.balance, 0\.45\)/);
    expect(summary).toMatch(/formatBahtCompact/);
    expect(review).toMatch(/useCountUp\(value, 0\.45\)/);
  });

  it("กลุ่ม 5 — เดือนว่างใน /review ใช้ภาษา piggy-empty", () => {
    expect(review).toContain("PiggyEmpty");
    expect(review).toContain("ไม่มีรายการในเดือนนี้");
    expect(review).not.toContain("CalendarX2");
  });

  it("กลุ่ม 2 — mark วาดแล้วเมื่อจากเดือนที่กราฟแสดงจริงเท่านั้น (เข้าจอครั้งแรกที่เดือนว่างต้องยัง grow-in)", () => {
    expect(review).toMatch(
      /if \(summary !== null && summary\.count > 0\) setChartsDrawn\(true\);/
    );
  });

  it("มาสคอตจุดที่ 1 — ยิ้ม badge เข้าภายใน 0.45s (delay 0.12 + 0.28)", () => {
    expect(overlay).toContain("MascotHappyFace");
    expect(overlay).toMatch(/duration: 0\.28, delay: 0\.12, ease: "easeOut"/);
  });

  it("กติกาแพลตฟอร์ม — ไม่เพิ่ม dependency ใหม่ (Framer Motion + Lottie เท่าเดิม)", () => {
    const pkg = JSON.parse(read("package.json")) as {
      dependencies: Record<string, string>;
      devDependencies: Record<string, string>;
    };
    const deps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
    expect(deps).toContain("framer-motion");
    expect(deps).toContain("lottie-react");
    expect(deps).not.toContain("@react-spring/web");
    expect(deps).not.toContain("react-spring");
    expect(deps).not.toContain("gsap");
    expect(deps).not.toContain("howler");
  });

  it("กติกาแพลตฟอร์ม — ไม่มี haptics/เสียงในชิ้นงานใหม่ทั้งหมด", () => {
    const files = [
      "components/month-slide.tsx",
      "components/undo-delete.ts",
      "components/undo-bar.tsx",
      "components/mascot-faces.tsx",
      "components/summary-card.tsx",
      "components/review-charts.tsx",
      "components/transaction-row.tsx",
      "components/save-confirm-overlay.tsx",
      "app/review/page.tsx",
      "app/list/page.tsx",
      "app/ev/page.tsx",
    ];
    for (const file of files) {
      const src = read(file);
      expect(src, file).not.toMatch(/vibrate|navigator\.haptic|Audio|new Audio|playSound/);
      // review-charts มีลูกศร "→" ในคอมเมนต์มาแต่เดิม (ATLA-948) — R14 ห้าม emoji ใน UI เท่านั้น
      if (file !== "components/review-charts.tsx") {
        expect(src, file).not.toMatch(EMOJI);
      }
    }
  });
});
