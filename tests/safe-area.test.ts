import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Guard ผลทดสอบจริง iPhone 17 Pro Max standalone (ATLA-811): เนื้อหาติดขอบบน
 * viewport-fit=cover + black-translucent ต้องมาคู่กับ safe-area inset ที่ body
 * (จุดเดียว) — simulator ไม่มี notch จึงกันด้วยการตรวจ CSS ต้นฉบับ ไม่ให้หาย
 * อีกต่อไป
 */
describe("safe-area PWA standalone", () => {
  const css = fs.readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");

  it("body เผื่อ env(safe-area-inset-top/bottom) แบบ dynamic (max() ไม่ hardcode ค่าต่อรุ่น)", () => {
    expect(css).toMatch(/padding-top:\s*max\(env\(safe-area-inset-top\),\s*0px\)/);
    expect(css).toMatch(/padding-bottom:\s*max\(env\(safe-area-inset-bottom\),\s*0px\)/);
  });

  it("layout มี viewport-fit=cover และ status bar แบบ black-translucent (คู่กับ inset)", () => {
    const layout = fs.readFileSync(path.join(process.cwd(), "app/layout.tsx"), "utf8");
    expect(layout).toContain('viewportFit: "cover"');
    expect(layout).toContain('statusBarStyle: "black-translucent"');
  });
});
