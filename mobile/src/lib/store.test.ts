import { describe, expect, it } from "vitest";

import { createMigratedTestDb } from "@/lib/test-sqlite-adapter";
import {
  countRows,
  deleteTransaction,
  learnFromNote,
  listCategories,
  listKeywords,
  listTransactions,
  listTransactionsByDate,
  quickEntry,
  updateTransaction,
} from "@/lib/store";
import { todayBangkok } from "@/lib/datetime";
import { summarizeToday } from "@/lib/today-summary";

describe("migrate + seed ครั้งแรก (local-first)", () => {
  it("ฐานข้อมูลใหม่ได้หมวด seed 8 หมวด + คำเรียนรู้เริ่มต้น ใช้จดด่วนได้ทันที (AC1.2)", async () => {
    const db = await createMigratedTestDb();
    const categories = await listCategories(db);
    expect(categories.map((c) => c.name)).toEqual([
      "อาหาร/เครื่องดื่ม",
      "เดินทาง",
      "บิล/ค่าสาธารณูปโภค",
      "ช้อปปิ้ง",
      "สุขภาพ",
      "บันเทิง",
      "ลงทุน",
      "อื่นๆ",
    ]);
    const keywords = await listKeywords(db);
    expect(keywords.length).toBeGreaterThan(0);
    expect(keywords.find((k) => k.keyword === "กาแฟ")).toBeDefined();
  });

  it("migrate รอบที่สองไม่ seed ซ้ำ", async () => {
    const db = await createMigratedTestDb();
    const { migrate } = await import("@/lib/db");
    await migrate(db);
    expect((await listCategories(db)).length).toBe(8);
  });
});

describe("จดด่วนบนเครื่อง (quickEntry)", () => {
  it("จด `60 กาแฟ` ได้ทันที ทายหมวดจากคำเรียนรู้ในเครื่อง + มี client_id (AC1.2/AC2.1)", async () => {
    const db = await createMigratedTestDb();
    const now = new Date("2026-11-11T04:30:00.000Z"); // 11:30 Asia/Bangkok
    const saved = await quickEntry(db, "60 กาแฟ", "expense", now);
    expect(saved.amount).toBe(6000);
    expect(saved.type).toBe("expense");
    expect(saved.category_name).toBe("อาหาร/เครื่องดื่ม");
    expect(saved.date).toBe(todayBangkok(now));
    expect(saved.note).toBe("กาแฟ");

    const rows = await listTransactions(db);
    expect(rows.length).toBe(1);
    expect(rows[0].client_id).toBeTruthy();
    expect(rows[0].created_at).toBe(now.toISOString());
  });

  it("ไม่มีจำนวนเงิน → ปฏิเสธชัดเจน เหมือน server เดิม", async () => {
    const db = await createMigratedTestDb();
    await expect(quickEntry(db, "กาแฟ")).rejects.toThrow(/ไม่พบจำนวนเงิน/);
    await expect(quickEntry(db, "   ")).rejects.toThrow();
  });

  it("ยอดวันนี้ (widget + hero) คิดจาก SQLite บนเครื่อง (AC6.1)", async () => {
    const db = await createMigratedTestDb();
    const today = todayBangkok();
    await quickEntry(db, "60 กาแฟ");
    await quickEntry(db, "500 ขายของ", "income");
    const summary = summarizeToday(await listTransactionsByDate(db, today));
    expect(summary.expenseSatang).toBe(6000);
    expect(summary.incomeSatang).toBe(50000);
  });
});

describe("แก้/ลบบนเครื่อง + เรียนรู้ keyword (AC3)", () => {
  it("AC3.2: จดคำใหม่ (ไม่ทายได้) → แก้เลือกหมวด → จดครั้งถัดไปทายถูก (offline flow บนเครื่อง)", async () => {
    const db = await createMigratedTestDb();
    // คำที่ไม่มีในตารางเรียนรู้ (ไม่ซ้อนคำ seed ใดๆ) → บันทึกได้แต่ไม่มีหมวด
    const saved = await quickEntry(db, "60 ค่าหอ");
    expect(saved.category_id).toBeNull();

    // ผู้ใช้เลือกหมวดผ่านจอแก้รายการ → แอปเรียนรู้บนเครื่อง
    const bills = (await listCategories(db)).find((c) => c.name === "บิล/ค่าสาธารณูปโภค")!;
    await updateTransaction(db, saved.id, {
      amount: saved.amount,
      type: saved.type,
      category_id: bills.id,
      date: saved.date,
      note: saved.note,
    });

    // จดครั้งถัดไป → ทายหมวดถูก
    const next = await quickEntry(db, "35 ค่าหอ");
    expect(next.category_id).toBe(bills.id);
  });

  it("เรียนซ้ำโดยไม่เปลี่ยนหมวด ไม่ churn updated_at (กติกาเดิมของ server)", async () => {
    const db = await createMigratedTestDb();
    const before = await listKeywords(db);
    const coffee = before.find((k) => k.keyword === "กาแฟ")!;
    await learnFromNote(db, "กาแฟ", coffee.category_id);
    const after = await listKeywords(db);
    expect(after.find((k) => k.keyword === "กาแฟ")!.updated_at).toBe(coffee.updated_at);
  });

  it("คำเรียนรู้ใหม่ชนะด้วย recency — กติกา parser เดิมผ่านตารางบนเครื่อง (AC3.3)", async () => {
    const db = await createMigratedTestDb();
    const drink = (await listCategories(db)).find((c) => c.name === "อาหาร/เครื่องดื่ม")!;
    const other = (await listCategories(db)).find((c) => c.name === "อื่นๆ")!;
    // กาแฟ map อาหารอยู่แล้ว — เรียนใหม่เป็นอื่นๆ ผ่านการแก้รายการ
    const saved = await quickEntry(db, "60 กาแฟ");
    await updateTransaction(db, saved.id, {
      amount: saved.amount,
      type: saved.type,
      category_id: other.id,
      date: saved.date,
      note: "กาแฟ",
    });
    const next = await quickEntry(db, "40 กาแฟ");
    expect(next.category_id).toBe(other.id);
    expect(next.category_id).not.toBe(drink.id);
  });

  it("ลบรายการ (AC2.1)", async () => {
    const db = await createMigratedTestDb();
    const saved = await quickEntry(db, "60 กาแฟ");
    expect(await deleteTransaction(db, saved.id)).toBe(true);
    expect(await listTransactions(db)).toHaveLength(0);
    expect(await deleteTransaction(db, saved.id)).toBe(false);
  });

  it("แก้รายการตรวจ input เหมือน server เดิม (จำนวนบวก/หมวดมีจริง)", async () => {
    const db = await createMigratedTestDb();
    const saved = await quickEntry(db, "60 กาแฟ");
    await expect(
      updateTransaction(db, saved.id, {
        amount: -5,
        type: "expense",
        category_id: null,
        date: saved.date,
        note: null,
      })
    ).rejects.toThrow();
    await expect(
      updateTransaction(db, saved.id, {
        amount: 100,
        type: "expense",
        category_id: 99999,
        date: saved.date,
        note: null,
      })
    ).rejects.toThrow("ไม่พบหมวดนี้");
    await expect(
      updateTransaction(db, 999, {
        amount: 100,
        type: "expense",
        category_id: null,
        date: saved.date,
        note: null,
      })
    ).rejects.toThrow("ไม่พบรายการนี้");
  });
});

describe("นับแถว (จอ ข้อมูล + ตรวจ import)", () => {
  it("countRows ครบ 3 ตาราง", async () => {
    const db = await createMigratedTestDb();
    await quickEntry(db, "60 กาแฟ");
    const rows = await countRows(db);
    expect(rows.transactions).toBe(1);
    expect(rows.categories).toBe(8);
    expect(rows.keywordCategories).toBeGreaterThan(0);
  });
});
