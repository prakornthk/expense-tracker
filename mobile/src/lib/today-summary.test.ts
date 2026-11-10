import { describe, expect, it } from "vitest";

import { todayBangkok } from "@/lib/datetime";
import { parseAmountBahtToSatang, summarizeToday } from "@/lib/today-summary";

describe("summarizeToday (ยอดวันนี้ — นิยามเดียวกับเว็บ)", () => {
  const today = "2026-11-10";

  it("รวมเฉพาะรายการวันนี้ แยกรายจ่าย/รายรับ (สตางค์)", () => {
    const summary = summarizeToday(
      [
        { date: today, type: "expense", amount: 6000 },
        { date: today, type: "expense", amount: 4550 },
        { date: today, type: "income", amount: 50000 },
        { date: "2026-11-09", type: "expense", amount: 999999 },
        { date: "2026-11-11", type: "income", amount: 1 },
      ],
      today
    );
    expect(summary).toEqual({ date: today, expenseSatang: 10550, incomeSatang: 50000 });
  });

  it("วันที่อ้างอิงเป็น Asia/Bangkok — เวลา 18:00Z ยังเป็นวันเดียวกัน แต่เข้าเส้นเที่ยงคืนแล้วเลื่อนวัน", () => {
    // 2026-11-10T16:59:00Z = 23:59 วันที่ 10 Bangkok; 17:00Z = 00:00 วันที่ 11
    expect(summarizeToday([], todayBangkok(new Date("2026-11-10T16:59:00Z"))).date).toBe(today);
    expect(summarizeToday([], todayBangkok(new Date("2026-11-10T17:00:00Z"))).date).toBe("2026-11-11");
  });

  it("ไม่มีรายการ → ยอด 0 (widget แสดง 0 ไม่ใช่ไม่มีข้อมูล)", () => {
    expect(summarizeToday([], today)).toEqual({ date: today, expenseSatang: 0, incomeSatang: 0 });
  });
});

describe("parseAmountBahtToSatang (ตรง flow แก้จำนวนของเว็บ)", () => {
  it("จำนวนปกติ ทศนิยม คั่นพัน", () => {
    expect(parseAmountBahtToSatang("60")).toBe(6000);
    expect(parseAmountBahtToSatang("45.50")).toBe(4550);
    expect(parseAmountBahtToSatang("1,250.75")).toBe(125075);
  });

  it("ตัดทศนิยมเกิน 2 ตำแหน่งด้วยการปัด (Math.round เหมือนเว็บ)", () => {
    expect(parseAmountBahtToSatang("10.555")).toBe(1056);
  });

  it("ไม่ใช่จำนวน / ติดลบ / ศูนย์ → null", () => {
    expect(parseAmountBahtToSatang("abc")).toBeNull();
    expect(parseAmountBahtToSatang("")).toBeNull();
    expect(parseAmountBahtToSatang("-5")).toBeNull();
    expect(parseAmountBahtToSatang("0")).toBeNull();
    expect(parseAmountBahtToSatang("0.001")).toBeNull();
  });
});
