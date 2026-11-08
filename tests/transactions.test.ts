import { describe, expect, it } from "vitest";
import {
  createTransaction,
  deleteTransaction,
  getTransaction,
  listTransactions,
  updateTransaction,
} from "@/lib/transactions";
import { listKeywords, learnKeywordsFromNote } from "@/lib/keywords";
import { listCategories } from "@/lib/categories";
import { parseQuickEntry } from "@/lib/parser";

function categoryIdByName(name: string): number {
  const category = listCategories().find((c) => c.name === name);
  if (!category) throw new Error(`ไม่พบหมวด: ${name}`);
  return category.id;
}

function createExpense(overrides: Partial<Parameters<typeof createTransaction>[0]> = {}) {
  return createTransaction({
    amount: 6000,
    type: "expense",
    category_id: null,
    date: "2026-11-08",
    note: "กาแฟ",
    ...overrides,
  });
}

describe("transactions CRUD", () => {
  it("สร้างรายการใหม่ได้ และอ่านกลับมาได้พร้อมชื่อหมวด", () => {
    const foodId = categoryIdByName("อาหาร/เครื่องดื่ม");
    const created = createExpense({ category_id: foodId });
    expect(created.id).toBeGreaterThan(0);
    expect(created.category_name).toBe("อาหาร/เครื่องดื่ม");
    expect(getTransaction(created.id)?.amount).toBe(6000);
  });

  it("แก้ไขทุก field ได้ (จำนวน/ประเภท/หมวด/วันที่/โน้ต)", () => {
    const created = createExpense();
    const investId = categoryIdByName("ลงทุน");
    const updated = updateTransaction(created.id, {
      amount: 10000,
      type: "income",
      category_id: investId,
      date: "2026-11-01",
      note: "ทดสอบแก้",
    });
    expect(updated).toMatchObject({
      amount: 10000,
      type: "income",
      category_id: investId,
      date: "2026-11-01",
      note: "ทดสอบแก้",
    });
  });

  it("ลบรายการได้ และลบซ้ำครั้งที่สอง → false", () => {
    const created = createExpense();
    expect(deleteTransaction(created.id)).toBe(true);
    expect(getTransaction(created.id)).toBeUndefined();
    expect(deleteTransaction(created.id)).toBe(false);
  });

  it("list เรียงวันที่ล่าสุดก่อน (วันเดียวกันเรียง id ล่าสุดก่อน)", () => {
    createExpense({ date: "2026-11-01", note: "เก่า" });
    createExpense({ date: "2026-11-08", note: "ใหม่ 1" });
    createExpense({ date: "2026-11-08", note: "ใหม่ 2" });
    const notes = listTransactions().map((t) => t.note);
    expect(notes).toEqual(["ใหม่ 2", "ใหม่ 1", "เก่า"]);
  });

  it("ไม่ expose payment_method ในผลลัพธ์ที่ส่งให้ UI", () => {
    const created = createExpense();
    expect(created).not.toHaveProperty("payment_method");
  });
});

describe("การเรียนรู้ keyword→หมวด", () => {
  it("seed keyword เริ่มต้น: กาแฟ → อาหาร/เครื่องดื่ม, ค่าไฟ → บิล/ค่าสาธารณูปโภค", () => {
    const keywords = listKeywords();
    const foodId = categoryIdByName("อาหาร/เครื่องดื่ม");
    const billId = categoryIdByName("บิล/ค่าสาธารณูปโภค");
    expect(parseQuickEntry("60 กาแฟ", keywords).predictedCategoryId).toBe(foodId);
    expect(parseQuickEntry("500 ค่าไฟ", keywords).predictedCategoryId).toBe(billId);
  });

  it("จดด่วนสร้างรายการตามที่ parser ตีความ: 60 THB, โน้ต กาแฟ, หมวดทายถูก", () => {
    const keywords = listKeywords();
    const parsed = parseQuickEntry("60 กาแฟ", keywords);
    const created = createExpense({
      amount: parsed.amountSatang!,
      note: parsed.note,
      category_id: parsed.predictedCategoryId,
    });
    expect(created.amount).toBe(6000);
    expect(created.note).toBe("กาแฟ");
    expect(created.category_name).toBe("อาหาร/เครื่องดื่ม");
  });

  it("เรียน น้ำ → หมวดใหม่แล้ว ค่าน้ำ ยังทาย บิล, น้ำมัน ยังทาย เดินทาง (substring filter)", () => {
    const investId = categoryIdByName("ลงทุน");
    // ผู้ใช้จด 30 น้ำ (ทาย อาหาร) แล้วแก้เป็น ลงทุน — flow เดียวกับ AC เรียนรู้
    learnKeywordsFromNote("น้ำ", investId);
    const billId = categoryIdByName("บิล/ค่าสาธารณูปโภค");
    const travelId = categoryIdByName("เดินทาง");
    expect(parseQuickEntry("500 ค่าน้ำ", listKeywords()).predictedCategoryId).toBe(billId);
    expect(parseQuickEntry("300 น้ำมัน", listKeywords()).predictedCategoryId).toBe(travelId);
    expect(parseQuickEntry("30 น้ำ", listKeywords()).predictedCategoryId).toBe(investId);
  });

  it("learnKeywordsFromNote ไม่ churn updated_at เมื่อหมวดเดิม (แก้รายการซ้ำไม่เปลี่ยนหมวด)", () => {
    const keywords = listKeywords();
    const foodId = categoryIdByName("อาหาร/เครื่องดื่ม");
    const before = keywords.find((k) => k.keyword === "กาแฟ")!;
    learnKeywordsFromNote("กาแฟ", foodId);
    const after = listKeywords().find((k) => k.keyword === "กาแฟ")!;
    expect(after.updated_at).toBe(before.updated_at);
    expect(after.category_id).toBe(foodId);
  });

  it("แก้หมวด กาแฟ เป็น ลงทุน แล้ว ครั้งถัดไประบบทาย ลงทุน", () => {
    const keywordsBefore = listKeywords();
    const parsed = parseQuickEntry("60 กาแฟ", keywordsBefore);
    const created = createExpense({
      amount: parsed.amountSatang!,
      note: parsed.note,
      category_id: parsed.predictedCategoryId,
    });
    const investId = categoryIdByName("ลงทุน");
    expect(created.category_id).not.toBe(investId);

    // ผู้ใช้แก้หมวดเป็น ลงทุน → ระบบเรียนรู้
    const updated = updateTransaction(created.id, {
      amount: created.amount,
      type: created.type,
      category_id: investId,
      date: created.date,
      note: created.note,
    });
    expect(updated?.category_id).toBe(investId);
    learnKeywordsFromNote(updated!.note!, investId);

    const keywordsAfter = listKeywords();
    expect(parseQuickEntry("100 กาแฟ", keywordsAfter).predictedCategoryId).toBe(investId);
  });

  it("เรียนรู้แล้ว keyword อื่นในโน้ตที่เคย map คนละหมวดก็ถูกจำเป็นหมวดใหม่", () => {
    const keywords = listKeywords();
    const travelId = categoryIdByName("เดินทาง");
    const parsed = parseQuickEntry("60 กาแฟ", keywords);
    const created = createExpense({ note: parsed.note, category_id: parsed.predictedCategoryId });
    updateTransaction(created.id, {
      amount: created.amount,
      type: created.type,
      category_id: travelId,
      date: created.date,
      note: created.note,
    });
    learnKeywordsFromNote(created.note!, travelId);
    expect(parseQuickEntry("60 กาแฟ", listKeywords()).predictedCategoryId).toBe(travelId);
  });

  it("โน้ตว่างหรือไม่มี keyword ที่รู้จัก → เรียนรู้ไม่พัง (no-op)", () => {
    expect(() => learnKeywordsFromNote("", 1)).not.toThrow();
    expect(() => learnKeywordsFromNote("คำแปลกๆ ที่ไม่มีในตาราง", 1)).not.toThrow();
  });
});
