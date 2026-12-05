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

  it("toast layer (sonner) ลอยใต้ top safe area ด้วย max(env(safe-area-inset-top)) ทั้ง offset และ mobileOffset (ATLA-886)", () => {
    const toaster = fs.readFileSync(path.join(process.cwd(), "components/ui/sonner.tsx"), "utf8");
    const inset = /max\(env\(safe-area-inset-top\),\s*\d+px\)/;
    const offsetMatch = toaster.match(/offset=\{\{\s*top:\s*"([^"]+)"/);
    const mobileOffsetMatch = toaster.match(/mobileOffset=\{\{\s*top:\s*"([^"]+)"/);
    expect(offsetMatch).toBeTruthy();
    expect(mobileOffsetMatch).toBeTruthy();
    expect(offsetMatch![1]).toMatch(inset);
    expect(mobileOffsetMatch![1]).toMatch(inset);
    // ห้ามกลับไปใช้ค่าคงที่ล้วน (ไม่มี env()) บน top offset ของ toast
    expect(toaster).not.toMatch(/(?<!mobile)offset=\{\{\s*top:\s*"\d+px"/);
  });
});
