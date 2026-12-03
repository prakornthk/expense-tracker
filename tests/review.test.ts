import { describe, expect, it } from "vitest";

/** การ์ด 2 — ตัวเลขจอทบทวน: นิยามตายตัวตาม CONTEXT.md (รายการซ้ำ, ตกหมวด, เทียบเดือนก่อน) */
import {
  categoryTotals,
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

describe("ตัวเลขการทบทวน (การ์ด 2 — นิยามตายตัว CONTEXT.md)", () => {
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
