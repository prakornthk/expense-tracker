/**
 * Converter backup NiSK (.db SQLite) → ไฟล์ JSON import (มติ 7 / S5)
 *
 * Schema ต้นทางตรง db/migrations/001_init.sql + 002_client_id.sql:
 * - ตารางหลักชื่อ `transactions` (ไม่ใช่ `expenses`)
 * - `amount` เป็น INTEGER หน่วยสตางค์ — **ต้อง ÷100** เป็นบาท ณ จุดนี้เท่านั้น
 * - `date` เป็น TEXT YYYY-MM-DD (Asia/Bangkok)
 * - `transactions.client_id` จาก migration 002
 * - `payment_method` มีคอลัมน์แต่ยังไม่ได้ใช้ (ไม่ย้าย)
 *
 * ห้ามนำเนื้อหาข้อมูลส่วนบุคคลขึ้นใบ/คอมเมนต์/PR — ตรวจด้วย checksum + จำนวนแถวเท่านั้น
 * อ้างอิง backup: expense-tracker-2026-11-11.db SHA256
 * b3cf9fd85899a37728bcfd550b860167cbba0316017369e8dd9dab39e10615bf (integrity_check ok)
 */

import initSqlJs, { type Database, type SqlJsStatic } from "sql.js";
import type { BackupFile } from "@/lib/backup";
import { satangToBaht, roundBaht } from "@/lib/amount";

let sqlPromise: Promise<SqlJsStatic> | null = null;

/**
 * wasm ถูก bundle เป็น asset ใน repo — ห้ามโหลด CDN ตอนรัน
 * build browser ของ sql.js (package exports field "browser") ใช้ dist/sql-wasm-browser.js
 * ซึ่งขอ **sql-wasm-browser.wasm** — ต้อง ship ไฟล์ชื่อนี้ใน public/ เท่านั้น
 * (โจทย์เดิม ship sql-wasm.wasm ของ node build → 404 ในเบราว์เซอร์ทุกตัว)
 */
export function loadSqlJs(): Promise<SqlJsStatic> {
  if (!sqlPromise) {
    sqlPromise = initSqlJs({ locateFile: (file) => `/${file}` });
  }
  return sqlPromise;
}

export class NiskImportError extends Error {}

const EXPECTED_TABLES = ["transactions", "categories", "keyword_categories"] as const;

function tableExists(db: Database, name: string): boolean {
  const res = db.exec(
    "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name=?",
    [name]
  );
  return (res[0]?.values[0]?.[0] as number) > 0;
}

function columnsOf(db: Database, table: string): string[] {
  const res = db.exec(`PRAGMA table_info(${table})`);
  return res[0]?.values.map((v) => v[1] as string) ?? [];
}

/** ตรวจ schema ตาม migration เดิม — เพี้ยนประการใด throw ทันทีก่อนอ่านข้อมูล */
export function validateSchema(db: Database): void {
  for (const table of EXPECTED_TABLES) {
    if (!tableExists(db, table)) {
      throw new NiskImportError(`ไฟล์ backup ไม่มีตาราง ${table} — ไม่ใช่ไฟล์ DB ของ expense tracker`);
    }
  }
  const txCols = columnsOf(db, "transactions");
  for (const col of ["id", "amount", "type", "category_id", "date", "note", "client_id"]) {
    if (!txCols.includes(col)) {
      throw new NiskImportError(`ตาราง transactions ขาดคอลัมน์ ${col} — schema ไม่ตรง migration เดิม`);
    }
  }
}

export interface NiskConvertStats {
  transactions: number;
  categories: number;
  keywordCategories: number;
  /** ผลรวมยอดรายจ่ายหลัง ÷100 (บาท) — ไว้เทียบกับผลรวมสตางค์ใน backup ÷100 เป๊ะ (AC7) */
  expenseTotalBaht: number;
  incomeTotalBaht: number;
}

/**
 * แปลงไบต์ของไฟล์ .db → BackupFile (JSON import สำหรับ applyBackup)
 * amount ÷100 ตรงจุดนี้จุดเดียว — แอปเก็บยอดเป็นบาท
 */
export async function convertNiskBackup(data: Uint8Array): Promise<{
  file: BackupFile;
  stats: NiskConvertStats;
}> {
  const SQL = await loadSqlJs();
  const db = new SQL.Database(data);
  try {
    validateSchema(db);

    const categories: BackupFile["categories"] = [];
    const catNameById = new Map<number, string>();
    {
      const res = db.exec("SELECT id, name FROM categories ORDER BY id");
      for (const row of res[0]?.values ?? []) {
        const id = row[0] as number;
        const name = String(row[1]);
        catNameById.set(id, name);
        categories.push({ name, created_at: "", updated_at: "" });
      }
    }

    const transactions: BackupFile["transactions"] = [];
    let expenseTotalSatang = 0;
    let incomeTotalSatang = 0;
    {
      const res = db.exec(
        "SELECT amount, type, category_id, date, note, client_id, created_at, updated_at FROM transactions ORDER BY id"
      );
      for (const row of res[0]?.values ?? []) {
        const amountSatang = row[0] as number;
        const type = row[1] === "income" ? "income" : "expense";
        if (typeof amountSatang !== "number" || !Number.isInteger(amountSatang)) {
          throw new NiskImportError("พบ amount ที่ไม่ใช่ INTEGER สตางค์ — ไม่นำเข้า");
        }
        if (type === "income") incomeTotalSatang += amountSatang;
        else expenseTotalSatang += amountSatang;
        const categoryId = row[2] === null || row[2] === undefined ? null : (row[2] as number);
        transactions.push({
          amount: roundBaht(satangToBaht(amountSatang)),
          type,
          category_name: categoryId !== null ? catNameById.get(categoryId) ?? null : null,
          date: String(row[3]),
          note: row[4] === null || row[4] === undefined ? null : String(row[4]),
          client_id: row[5] === null || row[5] === undefined ? null : String(row[5]),
          created_at: String(row[6] ?? ""),
          updated_at: String(row[7] ?? ""),
        });
      }
    }

    const keywordCategories: BackupFile["keyword_categories"] = [];
    {
      const res = db.exec("SELECT keyword, category_id, updated_at FROM keyword_categories");
      for (const row of res[0]?.values ?? []) {
        const categoryId = row[1] as number;
        const categoryName = catNameById.get(categoryId);
        if (categoryName === undefined) continue;
        keywordCategories.push({
          keyword: String(row[0]),
          category_name: categoryName,
          updated_at: String(row[2] ?? ""),
        });
      }
    }

    const stats: NiskConvertStats = {
      transactions: transactions.length,
      categories: categories.length,
      keywordCategories: keywordCategories.length,
      expenseTotalBaht: expenseTotalSatang / 100,
      incomeTotalBaht: incomeTotalSatang / 100,
    };

    return {
      file: {
        version: 2,
        exported_at: new Date().toISOString(),
        categories,
        transactions,
        keyword_categories: keywordCategories,
      },
      stats,
    };
  } finally {
    db.close();
  }
}
