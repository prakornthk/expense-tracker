import { describe, expect, it } from "vitest";
import { getDb, closeDb } from "@/lib/db";
import { DEFAULT_CATEGORIES } from "@/db/seed";

describe("migration + seed", () => {
  it("สร้างครบทั้ง 3 ตาราง: transactions / categories / keyword_categories", () => {
    const db = getDb();
    const tables = (
      db
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
        .all() as { name: string }[]
    ).map((r) => r.name);
    expect(tables).toContain("transactions");
    expect(tables).toContain("categories");
    expect(tables).toContain("keyword_categories");
  });

  it("transactions มี payment_method nullable และไม่มี NOT NULL constraint", () => {
    const db = getDb();
    const column = (
      db.prepare("PRAGMA table_info(transactions)").all() as {
        name: string;
        notnull: number;
      }[]
    ).find((c) => c.name === "payment_method");
    expect(column).toBeDefined();
    expect(column!.notnull).toBe(0);
  });

  it("transactions type จำกัดเฉพาะ income/expense", () => {
    const db = getDb();
    const now = new Date().toISOString();
    db.prepare(
      "INSERT INTO categories (name, created_at, updated_at) VALUES ('ทดสอบ', ?, ?)"
    ).run(now, now);
    const cat = db.prepare("SELECT id FROM categories").get() as { id: number };
    const insert = db.prepare(
      `INSERT INTO transactions (amount, type, category_id, date, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    expect(() => insert.run(5000, "income", cat.id, "2026-11-08", now, now)).not.toThrow();
    expect(() => insert.run(5000, "transfer", cat.id, "2026-11-08", now, now)).toThrow();
  });

  it("seed ชุดเริ่มต้น 8 หมวดครบตาม spec", () => {
    const db = getDb();
    const rows = db
      .prepare("SELECT name FROM categories ORDER BY id")
      .all() as { name: string }[];
    expect(rows.map((r) => r.name)).toEqual([...DEFAULT_CATEGORIES]);
    expect(rows).toHaveLength(8);
  });

  it("seed ไม่ duplicate เมื่อ migrate ซ้ำ", () => {
    const db = getDb();
    getDb(); // เรียกซ้ำ — ต้องยังมีแค่ 8 หมวด
    const count = (db.prepare("SELECT COUNT(*) AS n FROM categories").get() as { n: number }).n;
    expect(count).toBe(8);
  });

  it("ลบหมวดทั้งหมดทิ้งแล้ว restart ไม่ seed กลับมา (seed ครั้งเดียวตอนติดตั้ง)", () => {
    const db = getDb();
    db.prepare("DELETE FROM categories").run();
    closeDb();
    const reopened = getDb(); // จำลอง restart — เปิด DB เดิมใหม่
    const count = (
      reopened.prepare("SELECT COUNT(*) AS n FROM categories").get() as {
        n: number;
      }
    ).n;
    expect(count).toBe(0);
  });

  it("ลบหมวดแล้วรายการยังอยู่แต่ category_id เป็น NULL, ลบ keyword ตามหมวดทิ้ง", () => {
    const db = getDb();
    const now = new Date().toISOString();
    const cat = db
      .prepare("SELECT id FROM categories WHERE name = 'อาหาร/เครื่องดื่ม'")
      .get() as { id: number };
    db.prepare(
      `INSERT INTO transactions (amount, type, category_id, date, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(6000, "expense", cat.id, "2026-11-08", now, now);
    db.prepare(
      "INSERT INTO keyword_categories (keyword, category_id, updated_at) VALUES (?, ?, ?)"
    ).run("กาแฟ", cat.id, now);

    db.prepare("DELETE FROM categories WHERE id = ?").run(cat.id);

    const tx = db
      .prepare("SELECT amount, type, category_id FROM transactions")
      .get() as { amount: number; type: string; category_id: number | null };
    expect(tx.amount).toBe(6000);
    expect(tx.type).toBe("expense");
    expect(tx.category_id).toBeNull();
    const keywords = db.prepare("SELECT * FROM keyword_categories").all();
    expect(keywords).toHaveLength(0);
  });
});
