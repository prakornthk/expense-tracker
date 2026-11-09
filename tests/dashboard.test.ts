import { describe, expect, it } from "vitest";
import {
  addMonths,
  currentMonthBangkok,
  getCategoryBreakdown,
  getMonthSummary,
  getMonthlyTrend,
  getRecentTransactions,
  getTopExpenses,
  lastNMonths,
  monthBounds,
} from "@/lib/dashboard";
import { createTransaction } from "@/lib/transactions";
import { listCategories } from "@/lib/categories";
import { todayBangkok } from "@/lib/datetime";

function categoryIdByName(name: string): number {
  const category = listCategories().find((c) => c.name === name);
  if (!category) throw new Error(`ไม่พบหมวด: ${name}`);
  return category.id;
}

/** seed ที่กำหนด: ทุกยอดด้านล่างคือ expected value ที่เขียนไว้ล่วงหน้า (หน่วยบาท) */
function seedDashboardData(): void {
  const food = categoryIdByName("อาหาร/เครื่องดื่ม");
  const bill = categoryIdByName("บิล/ค่าสาธารณูปโภค");
  const travel = categoryIdByName("เดินทาง");
  const shopping = categoryIdByName("ช้อปปิ้ง");
  const entries: Array<{
    amount: number; // บาท
    type: "income" | "expense";
    category_id: number | null;
    date: string;
    note: string;
  }> = [
    { amount: 25000, type: "income", category_id: null, date: "2026-11-05", note: "เงินเดือน" },
    { amount: 60, type: "expense", category_id: food, date: "2026-11-08", note: "กาแฟ" },
    { amount: 45, type: "expense", category_id: food, date: "2026-11-08", note: "ชา" },
    { amount: 500, type: "expense", category_id: bill, date: "2026-11-10", note: "ค่าไฟ" },
    { amount: 350, type: "expense", category_id: travel, date: "2026-11-12", note: "ค่ารถ" },
    { amount: 100, type: "expense", category_id: null, date: "2026-11-13", note: "ของกินเก็บ" },
    { amount: 1000, type: "expense", category_id: shopping, date: "2026-10-15", note: "เสื้อ" },
    { amount: 5000, type: "income", category_id: null, date: "2026-10-20", note: "ขายของ" },
    { amount: 1200, type: "expense", category_id: null, date: "2026-09-01", note: "หนัง" },
  ];
  for (const e of entries) {
    createTransaction({
      amount: e.amount * 100,
      type: e.type,
      category_id: e.category_id,
      date: e.date,
      note: e.note,
    });
  }
}

describe("dashboard — เดือนสรุป", () => {
  it("ยอดรับ/จ่าย/คงเหลือ ตรงตาม seed (คงเหลือ = รับ − จ่าย)", () => {
    seedDashboardData();
    const summary = getMonthSummary("2026-11");
    // รับ 25,000, จ่าย 60+45+500+350+100 = 1,055, คงเหลือ 23,945
    expect(summary.incomeSatang).toBe(2_500_000);
    expect(summary.expenseSatang).toBe(105_500);
    expect(summary.balanceSatang).toBe(2_394_500);
  });

  it("รายการเดือนอื่นไม่ถูกนับมาในเดือนนี้", () => {
    seedDashboardData();
    const oct = getMonthSummary("2026-10");
    expect(oct.incomeSatang).toBe(500_000);
    expect(oct.expenseSatang).toBe(100_000);
    expect(oct.balanceSatang).toBe(400_000);
    const sep = getMonthSummary("2026-09");
    expect(sep.expenseSatang).toBe(120_000);
  });

  it("เดือนปัจจุบันตาม Asia/Bangkok — ไม่ใช่ UTC (ยอดคงเหลือต่อวันที่กรุงเทพฯ)", () => {
    seedDashboardData();
    const month = currentMonthBangkok();
    expect(month).toBe(todayBangkok().slice(0, 7));
    // seed ใส่รายการวันที่วันนี้ (Asia/Bangkok) — ต้องถูกนับในเดือนปัจจุบัน
    createTransaction({
      amount: 77_00,
      type: "expense",
      category_id: null,
      date: todayBangkok(),
      note: "วันนี้ (กรุงเทพฯ)",
    });
    const summary = getMonthSummary(month);
    const expectedExpense =
      (month === "2026-11" ? 105_500 : 0) + 7_700;
    const expectedIncome = month === "2026-11" ? 2_500_000 : 0;
    expect(summary.expenseSatang).toBe(expectedExpense);
    expect(summary.balanceSatang).toBe(expectedIncome - summary.expenseSatang);
  });

  it("เดือนที่ไม่มีรายการ → ศูนย์ทุกตัว", () => {
    seedDashboardData();
    expect(getMonthSummary("2026-01")).toEqual({
      month: "2026-01",
      incomeSatang: 0,
      expenseSatang: 0,
      balanceSatang: 0,
    });
  });
});

describe("dashboard — breakdown ตามหมวด", () => {
  it("รวมรายจ่ายตามหมวด เรียงมาก→น้อย และรวมรายการไม่มีหมวด", () => {
    seedDashboardData();
    const rows = getCategoryBreakdown("2026-11");
    expect(rows.map((r) => [r.category_name, r.expenseSatang])).toEqual([
      ["บิล/ค่าสาธารณูปโภค", 50_000],
      ["เดินทาง", 35_000],
      ["อาหาร/เครื่องดื่ม", 10_500],
      [null, 10_000], // ของกินเก็บ — ไม่มีหมวด
    ]);
  });
});

describe("dashboard — แนวโน้ม 6 เดือน", () => {
  it("ครบ 6 เดือน เรียงเก่า→ใหม่ และยอดตรงตาม seed", () => {
    seedDashboardData();
    const trend = getMonthlyTrend("2026-11", 6);
    expect(trend.map((t) => t.month)).toEqual([
      "2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11",
    ]);
    expect(trend[3]).toMatchObject({ month: "2026-09", expenseSatang: 120_000, incomeSatang: 0 });
    expect(trend[4]).toMatchObject({ month: "2026-10", expenseSatang: 100_000, incomeSatang: 500_000 });
    expect(trend[5]).toMatchObject({ month: "2026-11", expenseSatang: 105_500, incomeSatang: 2_500_000 });
  });
});

describe("dashboard — รายการล่าสุด + top รายจ่าย", () => {
  it("รายการล่าสุดเรียงวันที่ล่าสุดก่อน จำกัดจำนวน", () => {
    seedDashboardData();
    const recent = getRecentTransactions(3);
    expect(recent.map((t) => t.note)).toEqual(["ของกินเก็บ", "ค่ารถ", "ค่าไฟ"]);
  });

  it("top รายจ่ายเดือนนี้ เรียงยอดมาก→น้อย เฉพาะรายจ่ายของเดือนนั้น", () => {
    seedDashboardData();
    const top = getTopExpenses("2026-11", 2);
    expect(top.map((t) => [t.note, t.amount])).toEqual([
      ["ค่าไฟ", 50_000],
      ["ค่ารถ", 35_000],
    ]);
  });
});

describe("ตัวช่วยเดือน", () => {
  it("addMonths ข้ามปีได้", () => {
    expect(addMonths("2026-01", -1)).toBe("2025-12");
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2026-07", 0)).toBe("2026-07");
  });

  it("monthBounds จบวันสุดท้ายของเดือน (รวม ก.พ. ปีตรง)", () => {
    expect(monthBounds("2026-02")).toEqual({ start: "2026-02-01", end: "2026-02-28" });
    expect(monthBounds("2028-02")).toEqual({ start: "2028-02-01", end: "2028-02-29" });
    expect(monthBounds("2026-04")).toEqual({ start: "2026-04-01", end: "2026-04-30" });
    expect(monthBounds("2026-12")).toEqual({ start: "2026-12-01", end: "2026-12-31" });
  });

  it("lastNMonths เรียงเก่า→ใหม่", () => {
    expect(lastNMonths("2026-03", 3)).toEqual(["2026-01", "2026-02", "2026-03"]);
  });
});
