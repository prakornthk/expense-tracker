import { describe, expect, it } from "vitest";

/** การ์ด 2 — ตัวเลขจอทบทวน: นิยามตายตัวตาม GLOSSARY.md (รายการซ้ำ, ตกหมวด, เทียบเดือนก่อน) */
import {
  categoryCompareBars,
  categoryExpenseBars,
  categoryTotals,
  dailyExpenseBars,
  findDuplicatePairs,
  findUncategorized,
  monthDiff,
  summarizeMonth,
} from "@/lib/review";
import type { TransactionWithCategory } from "@/lib/local-store";

let nextRowId = 1;

function reviewRow(overrides: Partial<TransactionWithCategory> = {}): TransactionWithCategory {
  nextRowId += 1;
  return {
    id: nextRowId,
    amount: 60,
    type: "expense",
    category_id: null,
    category_name: null,
    date: "2026-12-03",
    note: null,
    client_id: null,
    created_at: "2026-12-03T04:00:00.000Z",
    updated_at: "2026-12-03T04:00:00.000Z",
    ...overrides,
  };
}

describe("ตัวเลขการทบทวน (การ์ด 2 — นิยามตายตัว GLOSSARY.md)", () => {
  it("summarizeMonth — รับ/จ่าย/สุทธิ/จำนวน ไม่ตกหลักทศนิยม", () => {
    const rows = [
      reviewRow({ amount: 45.5, type: "expense" }),
      reviewRow({ amount: 0.25, type: "expense" }),
      reviewRow({ amount: 300, type: "income" }),
    ];
    expect(summarizeMonth(rows)).toEqual({
      income: 300,
      expense: 45.75,
      net: 254.25,
      count: 3,
    });
  });

  it("monthDiff — เดือนก่อนยอด 0 → percent null แสดง '—' ไม่หารศูนย์ (AC3)", () => {
    expect(monthDiff(1200, 0)).toEqual({ value: 1200, percent: null });
    expect(monthDiff(1500, 1000)).toEqual({ value: 500, percent: 50 });
    expect(monthDiff(500, 1000)).toEqual({ value: -500, percent: -50 });
    expect(monthDiff(1000.5, 1000)).toEqual({ value: 0.5, percent: 0.1 });
  });

  it("รายการซ้ำ = จำนวนเท่ากัน + หมวดเดียวกัน + วันเดียวกัน (null ถือกลุ่มเดียวกัน)", () => {
    const rows = [
      reviewRow({ amount: 60, category_id: 1, category_name: "อาหาร/เครื่องดื่ม", date: "2026-12-03" }),
      reviewRow({ amount: 60, category_id: 1, category_name: "อาหาร/เครื่องดื่ม", date: "2026-12-03" }),
      // ต่างวัน — ไม่ซ้ำ
      reviewRow({ amount: 60, category_id: 1, category_name: "อาหาร/เครื่องดื่ม", date: "2026-12-04" }),
      // ต่างหมวด — ไม่ซ้ำ
      reviewRow({ amount: 60, category_id: 2, category_name: "เดินทาง", date: "2026-12-03" }),
      // null + null วันเดียวกัน — ซ้ำ (null ถือเป็นกลุ่มเดียวกัน)
      reviewRow({ amount: 80, category_id: null, date: "2026-12-05" }),
      reviewRow({ amount: 80, category_id: null, date: "2026-12-05" }),
      // ยอดเดียวกันไม่ตรงกัน — ไม่ซ้ำ
      reviewRow({ amount: 99, category_id: 1, category_name: "อาหาร/เครื่องดื่ม", date: "2026-12-06" }),
    ];
    const pairs = findDuplicatePairs(rows);
    expect(pairs).toHaveLength(2);
    for (const [a, b] of pairs) {
      expect(a.amount).toBe(b.amount);
      expect(a.category_id).toBe(b.category_id);
      expect(a.date).toBe(b.date);
    }
  });

  it("กลุ่มซ้ำ 3 รายการ → จับคู่ได้ 3 คู่ (กี่คู่ก็ได้)", () => {
    const rows = [1, 2, 3].map((i) =>
      reviewRow({ amount: 25, category_id: 1, category_name: "อาหาร/เครื่องดื่ม", date: "2026-12-03", note: `ครั้งที่ ${i}` })
    );
    expect(findDuplicatePairs(rows)).toHaveLength(3);
  });

  it("ตกหมวด = category_id null หรือหมวด 'อื่นๆ' เท่านั้น — เรียงวันใหม่→เก่า", () => {
    const rows = [
      reviewRow({ date: "2026-12-01", category_id: null, category_name: null }),
      reviewRow({ date: "2026-12-05", category_id: 8, category_name: "อื่นๆ" }),
      reviewRow({ date: "2026-12-03", category_id: 1, category_name: "อาหาร/เครื่องดื่ม" }),
    ];
    const flagged = findUncategorized(rows);
    expect(flagged.map((r) => r.date)).toEqual(["2026-12-05", "2026-12-01"]);
  });

  it("categoryTotals — รวมต่อหมวด (null = ไม่มีหมวด) เรียงจ่ายมาก→น้อย", () => {
    const rows = [
      reviewRow({ amount: 100, category_id: 1, category_name: "อาหาร/เครื่องดื่ม" }),
      reviewRow({ amount: 50, category_id: 1, category_name: "อาหาร/เครื่องดื่ม" }),
      reviewRow({ amount: 500, category_id: 2, category_name: "เดินทาง" }),
      reviewRow({ amount: 40, type: "income", category_id: 1, category_name: "อาหาร/เครื่องดื่ม" }),
      reviewRow({ amount: 10, category_id: null }),
    ];
    const totals = categoryTotals(rows);
    expect(totals[0]).toEqual({ name: "เดินทาง", income: 0, expense: 500, count: 1 });
    expect(totals[1]).toEqual({ name: "อาหาร/เครื่องดื่ม", income: 40, expense: 150, count: 3 });
    expect(totals.at(-1)).toEqual({ name: null, income: 0, expense: 10, count: 1 });
  });
});

describe("กราฟจอทบทวน (ATLA-859 — pure aggregate ไม่แตะ IDB)", () => {
  it("categoryExpenseBars — เฉพาะ expense > 0 เรียงมาก→น้อย ตัวเลขตรง categoryTotals", () => {
    const rows = [
      reviewRow({ amount: 150, category_id: 1, category_name: "อาหาร/เครื่องดื่ม" }),
      reviewRow({ amount: 500, category_id: 2, category_name: "เดินทาง" }),
      // หมวดมีแต่รายรับ — ไม่เข้ากราฟจ่าย
      reviewRow({ amount: 300, type: "income", category_id: 3, category_name: "ลงทุน" }),
      // อื่นๆ = หมวดปกติของตัวเอง
      reviewRow({ amount: 25, category_id: 8, category_name: "อื่นๆ" }),
      // ไม่มีหมวด (null)
      reviewRow({ amount: 10, category_id: null, category_name: null }),
      // จ่าย 0 — ไม่เข้ากราฟ
      reviewRow({ amount: 0, category_id: 2, category_name: "เดินทาง" }),
    ];
    const bars = categoryExpenseBars(rows);
    expect(bars).toEqual([
      { name: "เดินทาง", expense: 500 },
      { name: "อาหาร/เครื่องดื่ม", expense: 150 },
      { name: "อื่นๆ", expense: 25 },
      { name: null, expense: 10 },
    ]);
    // ทุกแท่งตรงตารางยอดต่อหมวดบนจอเดียวกัน
    const totalOf = (name: string | null) =>
      categoryTotals(rows).find((t) => t.name === name)?.expense ?? 0;
    for (const bar of bars) {
      expect(bar.expense).toBe(totalOf(bar.name));
    }
  });

  it("dailyExpenseBars — เดือน 31 วันครบทุกวัน วันไม่มีรายการ = 0 ผลรวม = ยอดจ่ายเดือน", () => {
    const rows = [
      reviewRow({ amount: 60, type: "expense", date: "2026-01-01" }),
      reviewRow({ amount: 45.5, type: "expense", date: "2026-01-31" }),
      reviewRow({ amount: 300, type: "income", date: "2026-01-15" }),
    ];
    const bars = dailyExpenseBars(rows, "2026-01");
    expect(bars).toHaveLength(31);
    expect(bars[0]).toBe(60);
    expect(bars[30]).toBe(45.5);
    expect(bars.slice(1, 30).every((v) => v === 0)).toBe(true);
    expect(bars.reduce((a, b) => a + b, 0)).toBe(105.5);
    expect(dailyExpenseBars(rows, "2026-01").reduce((a, b) => a + b, 0)).toBe(
      summarizeMonth(rows.filter((r) => r.type === "expense")).expense
    );
  });

  it("dailyExpenseBars — กุมภาพันธ์ ปีอธิกสุรทิน 29 วัน / ปีปกติ 28 วัน", () => {
    expect(dailyExpenseBars([], "2028-02")).toHaveLength(29);
    expect(dailyExpenseBars([], "2026-02")).toHaveLength(28);
    const leap = dailyExpenseBars(
      [reviewRow({ amount: 99, type: "expense", date: "2028-02-29" })],
      "2028-02"
    );
    expect(leap[28]).toBe(99);
  });

  it("categoryCompareBars — union หมวดทั้งสองเดือน ฝั่งไหนไม่มี = 0 เรียงตามเดือนปัจจุบัน", () => {
    const current = [
      reviewRow({ amount: 120, category_id: 1, category_name: "อาหาร/เครื่องดื่ม" }),
      reviewRow({ amount: 80, category_id: null, category_name: null }),
    ];
    const prev = [
      reviewRow({ amount: 50, category_id: 1, category_name: "อาหาร/เครื่องดื่ม", date: "2026-11-02" }),
      reviewRow({ amount: 400, category_id: 2, category_name: "เดินทาง", date: "2026-11-05" }),
    ];
    const bars = categoryCompareBars(current, prev);
    expect(bars).toEqual([
      { name: "อาหาร/เครื่องดื่ม", current: 120, previous: 50 },
      { name: null, current: 80, previous: 0 },
      { name: "เดินทาง", current: 0, previous: 400 },
    ]);
  });

  it("categoryCompareBars — เดือนก่อนยอด 0 ไม่เกิด NaN/Infinity ทั้งชุด", () => {
    const current = [
      reviewRow({ amount: 120.25, category_id: 1, category_name: "อาหาร/เครื่องดื่ม" }),
    ];
    // เดือนก่อนมีแต่รายรับ — จ่าย 0 ทุกหมวด
    const prev = [
      reviewRow({ amount: 500, type: "income", category_id: 1, category_name: "อาหาร/เครื่องดื่ม", date: "2026-11-02" }),
    ];
    const bars = categoryCompareBars(current, prev);
    expect(bars).toEqual([
      { name: "อาหาร/เครื่องดื่ม", current: 120.25, previous: 0 },
    ]);
    for (const bar of bars) {
      expect(Number.isFinite(bar.current)).toBe(true);
      expect(Number.isFinite(bar.previous)).toBe(true);
    }
  });

  it("categoryCompareBars — แถวจ่าย 0 บาทไม่ทำให้กราฟว่างเป็นแท่งกว้าง 0 (AC4)", () => {
    const current = [
      reviewRow({ amount: 0, category_id: 1, category_name: "อาหาร/เครื่องดื่ม" }),
    ];
    const prev = [
      reviewRow({ amount: 0, category_id: 2, category_name: "เดินทาง", date: "2026-11-05" }),
    ];
    expect(categoryCompareBars(current, prev)).toEqual([]);
    // ผสมกับจ่ายจริง — หมวด 0 บาทถูกตัด หมวดที่มียอดคงอยู่
    const mixed = categoryCompareBars(
      [
        reviewRow({ amount: 0, category_id: 1, category_name: "อาหาร/เครื่องดื่ม" }),
        reviewRow({ amount: 90, category_id: 2, category_name: "เดินทาง" }),
      ],
      prev
    );
    expect(mixed).toEqual([{ name: "เดินทาง", current: 90, previous: 0 }]);
  });
});
