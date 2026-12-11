import { describe, expect, it } from "vitest";
import { addDaysBangkok, bangkokDow, todayBangkok } from "@/lib/datetime";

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

describe("bangkokDow", () => {
  it("2026-12-03 กรุงเทพฯ = วันพฤหัสบดี (4)", () => {
    // 2026-12-03 04:00 UTC = 11:00 กรุงเทพฯ วันพฤหัส
    expect(bangkokDow(new Date("2026-12-03T04:00:00Z"))).toBe(4);
  });

  it("ข้ามเที่ยวคืน UTC ก็นับตามวันกรุงเทพฯ", () => {
    // 2026-12-03 17:00 UTC = 2026-12-04 00:00 น. กรุงเทพฯ = ศุกร์
    expect(bangkokDow(new Date("2026-12-03T17:00:00Z"))).toBe(5);
  });
});

describe("addDaysBangkok", () => {
  it("ย้อน 1 วัน ข้ามเดือน", () => {
    expect(addDaysBangkok("2026-12-01", -1)).toBe("2026-11-30");
  });

  it("ย้อน 1 วัน ข้ามปี", () => {
    expect(addDaysBangkok("2026-01-01", -1)).toBe("2025-12-31");
  });

  it("ย้อน 7 วัน คงรูป YYYY-MM-DD", () => {
    expect(addDaysBangkok("2026-12-09", -7)).toBe("2026-12-02");
  });

  it("เลื่อนไป 0 วันคืนค่าเดิม", () => {
    expect(addDaysBangkok("2026-12-03", 0)).toBe("2026-12-03");
  });
});
