import { describe, expect, it } from "vitest";
import {
  findDuplicatePairs,
  getMonthlyReview,
  isDuplicatePair,
  isUncategorized,
  listUncategorizedTransactions,
  noteSimilarity,
  normalizeNote,
  filterByMonth,
} from "@/lib/audit";
import { createTransaction, listTransactions } from "@/lib/transactions";
import { listCategories } from "@/lib/categories";

function categoryIdByName(name: string): number {
  const category = listCategories().find((c) => c.name === name);
  if (!category) throw new Error(`ไม่พบหมวด: ${name}`);
  return category.id;
}

function addTx(opts: {
  amount: number; // บาท
  type?: "income" | "expense";
  category?: string | null;
  date: string;
  note?: string | null;
}) {
  return createTransaction({
    amount: opts.amount * 100,
    type: opts.type ?? "expense",
    category_id:
      opts.category === undefined
        ? categoryIdByName("อาหาร/เครื่องดื่ม")
        : opts.category === null
          ? null
          : categoryIdByName(opts.category),
    date: opts.date,
    note: opts.note ?? null,
  });
}

describe("จับรายการซ้ำ", () => {
  it("seed รายการซ้ำ 2 รายการ (จำนวน/วันที่/โน้ตใกล้กัน) → audit ชี้ได้", () => {
    addTx({ amount: 60, date: "2026-11-08", note: "กาแฟ" });
    addTx({ amount: 60, date: "2026-11-09", note: "กาแฟ" });
    const pairs = findDuplicatePairs();
    expect(pairs).toHaveLength(1);
    expect(pairs[0].a.note).toBe("กาแฟ");
    expect(pairs[0].b.note).toBe("กาแฟ");
    expect(pairs[0].dateDiffDays).toBe(1);
    expect(pairs[0].amountDiffSatang).toBe(0);
  });

  it("รายการปกติ (ต่างรายการกันชัด) ไม่ถูก flag", () => {
    addTx({ amount: 60, date: "2026-11-08", note: "กาแฟ" });
    addTx({ amount: 500, date: "2026-11-10", note: "ค่าไฟ", category: "บิล/ค่าสาธารณูปโภค" });
    addTx({ amount: 120, date: "2026-11-20", note: "กาแฟ" });
    expect(findDuplicatePairs()).toHaveLength(0);
  });

  it("เกณฑ์ต้องครบทั้งสามอย่าง — ขาดตัวใดตัวหนึ่งไม่ flag", () => {
    const a = addTx({ amount: 60, date: "2026-11-08", note: "กาแฟ" });
    // จำนวน+โน้ตใกล้กัน แต่วันที่ห่าง 3 วัน → ไม่ flag
    const far = addTx({ amount: 60, date: "2026-11-11", note: "กาแฟ" });
    expect(isDuplicatePair(a, far)).toBe(false);
    // จำนวน+วันที่ใกล้กัน แต่โน้ตต่างกันชัด → ไม่ flag
    const other = addTx({ amount: 60, date: "2026-11-08", note: "ตอกยาง" });
    expect(isDuplicatePair(a, other)).toBe(false);
    // วันที่+โน้ตใกล้กัน แต่จำนวนต่างกันเกิน 5% → ไม่ flag
    const pricier = addTx({ amount: 100, date: "2026-11-08", note: "กาแฟ" });
    expect(isDuplicatePair(a, pricier)).toBe(false);
    // จำนวนใกล้กัน (ต่าง 2 บาท = 3.3%) วันที่เดียวกัน โน้ตเดียวกัน → flag
    const close = addTx({ amount: 62, date: "2026-11-08", note: "กาแฟ" });
    expect(isDuplicatePair(a, close)).toBe(true);
  });

  it("โน้ตคล้ายกัน (พิมพ์ผิดเล็กน้อย/ช่องว่างต่างกัน) ยัง flag ได้", () => {
    const a = addTx({ amount: 80, date: "2026-11-05", note: "ข้าวมันไก่" });
    const b = addTx({ amount: 80, date: "2026-11-06", note: "ข้าวมันไก่่" }); // พิมพ์วรรณยุกต์ซ้ำ
    expect(isDuplicatePair(a, b)).toBe(true);
  });

  it("โน้ตว่างทั้งคู่ — จำนวน+วันที่ใกล้กันก็ flag (โน้ตเหมือนกันสมบูรณ์)", () => {
    const a = addTx({ amount: 45, date: "2026-11-03", note: null, category: null });
    const b = addTx({ amount: 45, date: "2026-11-04", note: null, category: null });
    expect(isDuplicatePair(a, b)).toBe(true);
  });

  it("noteSimilarity: เทียบเคสสำคัญ", () => {
    expect(noteSimilarity("กาแฟ", "กาแฟ ")).toBe(1);
    expect(noteSimilarity(null, "กาแฟ")).toBe(0);
    expect(noteSimilarity(null, null)).toBe(1);
    expect(noteSimilarity("กาแฟ", "กาแฟ")).toBe(1);
    expect(noteSimilarity("ข้าวผัด", "ข้าวผัดหมู")).toBeCloseTo(0.7);
    expect(noteSimilarity("กาแฟ", "ตอกยาง")).toBeLessThan(0.4);
    expect(normalizeNote("  กาแฟ  ดำ ")).toBe("กาแฟ ดำ");
  });
});

describe("จับหมวดตกหล่น", () => {
  it("รายการไม่มีหมวด และหมวด 'อื่นๆ' → อยู่ในรายการที่ควรตรวจ; หมวดปกติไม่อยู่", () => {
    addTx({ amount: 60, date: "2026-11-08", note: "กาแฟ" }); // มีหมวดปกติ
    const noCat = addTx({ amount: 30, date: "2026-11-08", note: "ของกินเก็บ", category: null });
    const other = addTx({ amount: 150, date: "2026-11-09", note: "เบ็ดเตล็ด", category: "อื่นๆ" });
    const flagged = listUncategorizedTransactions();
    // list เรียงวันที่ล่าสุดก่อน → เบ็ดเตล็ด (11-09) มาก่อน ของกินเก็บ (11-08)
    expect(flagged.map((t) => t.id)).toEqual([other.id, noCat.id]);
    expect(isUncategorized(noCat)).toBe(true);
    expect(isUncategorized(other)).toBe(true);
  });
});

describe("หน้าทบทวนรายเดือน (Review)", () => {
  it("สรุปเดือนนั้น + เทียบเดือนก่อน ถูกต้องตาม seed", () => {
    addTx({ amount: 20000, type: "income", category: null, date: "2026-11-01", note: "เงินเดือน" });
    addTx({ amount: 60, date: "2026-11-08", note: "กาแฟ" });
    addTx({ amount: 500, date: "2026-11-10", note: "ค่าไฟ", category: "บิล/ค่าสาธารณูปโภค" });
    addTx({ amount: 15000, type: "income", category: null, date: "2026-10-01", note: "เงินเดือน" });
    addTx({ amount: 1000, date: "2026-10-15", note: "เสื้อ", category: "ช้อปปิ้ง" });

    const review = getMonthlyReview("2026-11");
    expect(review.prevMonth).toBe("2026-10");
    expect(review.summary).toEqual({
      month: "2026-11",
      incomeSatang: 2_000_000,
      expenseSatang: 56_000,
      balanceSatang: 1_944_000,
    });
    expect(review.prevSummary).toEqual({
      month: "2026-10",
      incomeSatang: 1_500_000,
      expenseSatang: 100_000,
      balanceSatang: 1_400_000,
    });
    // breakdown เทียบรายจ่ายตามหมวดได้
    expect(review.breakdown.find((r) => r.category_name === "บิล/ค่าสาธารณูปโภค")?.expenseSatang).toBe(50_000);
    expect(review.prevBreakdown.find((r) => r.category_name === "ช้อปปิ้ง")?.expenseSatang).toBe(100_000);
  });

  it("จุดที่ควรตรวจ: จับซ้ำ/ไม่มีหมวดเฉพาะรายการในเดือนที่ทบทวน", () => {
    // เดือน 10 มีรายการซ้ำ + ไม่มีหมวด
    addTx({ amount: 60, date: "2026-10-01", note: "กาแฟ" });
    addTx({ amount: 60, date: "2026-10-02", note: "กาแฟ" });
    addTx({ amount: 30, date: "2026-10-03", note: "เก็บ", category: null });
    // เดือน 11 สะอาด
    addTx({ amount: 60, date: "2026-11-01", note: "กาแฟ" });

    const reviewOct = getMonthlyReview("2026-10");
    expect(reviewOct.duplicates).toHaveLength(1);
    expect(reviewOct.uncategorized).toHaveLength(1);

    const reviewNov = getMonthlyReview("2026-11");
    expect(reviewNov.duplicates).toHaveLength(0);
    expect(reviewNov.uncategorized).toHaveLength(0);
  });

  it("filterByMonth ตัดเฉพาะช่วงวันของเดือน", () => {
    addTx({ amount: 60, date: "2026-10-31", note: "ปลายเดือนก่อน" });
    addTx({ amount: 60, date: "2026-11-01", note: "ต้นเดือนนี้" });
    addTx({ amount: 60, date: "2026-11-30", note: "ปลายเดือนนี้" });
    addTx({ amount: 60, date: "2026-12-01", note: "ต้นเดือนหน้า" });
    const nov = filterByMonth(listTransactions(), "2026-11");
    expect(nov.map((t) => t.note)).toEqual(["ปลายเดือนนี้", "ต้นเดือนนี้"]);
  });
});
