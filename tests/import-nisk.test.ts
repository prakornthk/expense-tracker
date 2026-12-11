import fs from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import initSqlJs from "sql.js";
import {
  NiskImportError,
  convertNiskBackup,
} from "@/lib/import-nisk";

/**
 * Fixture จำลอง backup ของ server เก่า — schema ตรง db/migrations/001_init.sql
 * + 002_client_id.sql: transactions.amount เป็น INTEGER สตางค์
 * ยอดใน fixture ตั้งให้ผลรวม ÷100 ตรงเช็คง่าย (AC7)
 */
let dbBytes: Uint8Array;

beforeAll(async () => {
  const SQL = await initSqlJs();
  const db = new SQL.Database();
  db.run(`
    CREATE TABLE categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      amount INTEGER NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('income','expense')),
      category_id INTEGER REFERENCES categories(id),
      date TEXT NOT NULL,
      note TEXT,
      client_id TEXT UNIQUE,
      payment_method TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE keyword_categories (
      keyword TEXT PRIMARY KEY,
      category_id INTEGER NOT NULL REFERENCES categories(id),
      updated_at TEXT NOT NULL
    );
  `);
  db.run(
    "INSERT INTO categories (name, created_at, updated_at) VALUES (?, ?, ?), (?, ?, ?)",
    ["อาหาร/เครื่องดื่ม", "2026-01-01T00:00:00Z", "2026-01-01T00:00:00Z", "เดินทาง", "2026-01-01T00:00:00Z", "2026-01-01T00:00:00Z"]
  );
  // รวม expense สตางค์ = 6000 + 12050 + 3500 = 21,550 → บาท 215.50
  // income สตางค์ = 150000 → บาท 1,500
  db.run(
    `INSERT INTO transactions (amount, type, category_id, date, note, client_id, created_at, updated_at)
     VALUES
       (6000, 'expense', 1, '2026-11-10', 'กาแฟ', 'tx-1', '2026-11-10T03:57:00Z', '2026-11-10T03:57:00Z'),
       (12050, 'expense', 2, '2026-11-10', 'grab เข้าออฟฟิศ', 'tx-2', '2026-11-10T04:00:00Z', '2026-11-10T04:00:00Z'),
       (3500, 'expense', NULL, '2026-11-11', NULL, NULL, '2026-11-11T02:00:00Z', '2026-11-11T02:00:00Z'),
       (150000, 'income', NULL, '2026-11-11', 'เงินเดือน', 'tx-3', '2026-11-11T09:00:00Z', '2026-11-11T09:00:00Z')`
  );
  db.run(
    "INSERT INTO keyword_categories (keyword, category_id, updated_at) VALUES (?, 1, ?), (?, 2, ?), (?, 1, ?)",
    ["กาแฟ", "2026-06-01T00:00:00Z", "grab", "2026-06-01T00:00:00Z", "ค่าไฟ", "2026-06-01T00:00:00Z"]
  );
  dbBytes = new Uint8Array(db.export());
  db.close();
});

describe("NiSK backup converter (AC7 — มติ 7: สตางค์ ÷100 ที่ converter)", () => {
  it("แปลงได้ — จำนวนแถว + ยอด ÷100 เป๊ะ", async () => {
    const { file, stats } = await convertNiskBackup(dbBytes);
    expect(stats.transactions).toBe(4);
    expect(stats.categories).toBe(2);
    expect(stats.keywordCategories).toBe(3);
    // สตางค์ 21,550 → บาท 215.5 เป๊ะ
    expect(stats.expenseTotalBaht).toBe(215.5);
    expect(stats.incomeTotalBaht).toBe(1500);
    // แถวเก็บเป็นบาทแล้ว (÷100 แล้วใน file)
    const amounts = file.transactions.map((t) => t.amount).sort((a, b) => a - b);
    expect(amounts).toEqual([35, 60, 120.5, 1500]);
    // client_id + note ติดมา, payment_method ไม่ย้าย
    const first = file.transactions.find((t) => t.client_id === "tx-1")!;
    expect(first.note).toBe("กาแฟ");
    expect(first.category_name).toBe("อาหาร/เครื่องดื่ม");
  });

  it("หมวด null → category_name null; keyword map ผ่านชื่อหมวด", async () => {
    const { file } = await convertNiskBackup(dbBytes);
    const noCat = file.transactions.find((t) => t.amount === 35)!;
    expect(noCat.category_name).toBeNull();
    expect(file.keyword_categories.map((k) => k.keyword).sort()).toEqual(
      ["กาแฟ", "ค่าไฟ", "grab"].sort()
    );
  });

  it("ไฟล์ไม่ใช่ DB ของแอป → NiskImportError", async () => {
    const SQL = await initSqlJs();
    const db = new SQL.Database();
    db.run("CREATE TABLE users (id INTEGER)");
    const bytes = new Uint8Array(db.export());
    db.close();
    await expect(convertNiskBackup(bytes)).rejects.toBeInstanceOf(NiskImportError);
  });

  it("schema ขาดคอลัมน์ client_id → NiskImportError", async () => {
    const SQL = await initSqlJs();
    const db = new SQL.Database();
    db.run("CREATE TABLE transactions (id INTEGER, amount INTEGER)");
    db.run("CREATE TABLE categories (id INTEGER, name TEXT)");
    db.run("CREATE TABLE keyword_categories (keyword TEXT, category_id INTEGER)");
    const bytes = new Uint8Array(db.export());
    db.close();
    await expect(convertNiskBackup(bytes)).rejects.toBeInstanceOf(NiskImportError);
  });

  it("fixture bytes เขียนลงดิสก์ได้แบบ non-empty (sanity)", () => {
    const tmp = path.join(process.cwd(), "tests", ".fixture-sanity.tmp");
    fs.writeFileSync(tmp, dbBytes);
    expect(fs.statSync(tmp).size).toBeGreaterThan(0);
    fs.rmSync(tmp);
  });
});
