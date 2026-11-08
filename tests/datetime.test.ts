import { describe, expect, it } from "vitest";
import { todayBangkok } from "@/lib/datetime";

describe("datetime (Asia/Bangkok)", () => {
  it("UTC ก่อนเที่ยงคืนกรุงเทพฯ → วันที่ยังเป็นวันเดิมตามกรุงเทพฯ", () => {
    // 2026-11-08 21:00 UTC = 2026-11-09 04:00 น. กรุงเทพฯ
    expect(todayBangkok(new Date("2026-11-08T21:00:00Z"))).toBe("2026-11-09");
  });

  it("กรุงเทพฯ เที่ยงคืนเลยไปแล้ว → วันที่ใหม่", () => {
    // 2026-11-08 17:30 UTC = 2026-11-09 00:30 น. กรุงเทพฯ
    expect(todayBangkok(new Date("2026-11-08T17:30:00Z"))).toBe("2026-11-09");
  });

  it("รูปแบบ YYYY-MM-DD", () => {
    expect(todayBangkok(new Date("2026-01-02T10:00:00Z"))).toMatch(
      /^\d{4}-\d{2}-\d{2}$/
    );
  });
});
