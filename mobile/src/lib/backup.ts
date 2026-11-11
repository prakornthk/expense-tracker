import type { LocalDb } from "@/lib/db";

/**
 * Export/import ไฟล์สำรอง JSON (มติ 4 — backup + ย้ายเครื่อง) และตัวกลางของ
 * import ประวัติจาก NiSK (AC5) — NiSK converter แพ็กแถวเป็น BackupPayload รูปเดียวกัน
 * แล้วเข้า applyBackup ทางเดียวกับไฟล์ export ของแอป
 *
 * idempotent (AC4.3 — import ซ้ำไม่เกิดรายการซ้ำ):
 * - categories จับคู่ด้วย name (UNIQUE เดิม) — หมวดที่มีอยู่เก็บ id เดิม, แถวที่ import ผูกผ่าน idMap
 * - transactions dedupe ด้วย client_id ก่อน แล้ว natural key
 *   (amount, type, date, note, created_at) — แถวจริงแต่ละรายการมี created_at ต่างกัน
 *   รายการซ้ำแบบชอบจิ้มสองรอบในไฟล์เดียวจึงไม่ถูกตัดหาย
 * - keyword จับคู่ด้วย keyword — มีอยู่แล้วข้าม (เก็บการเรียนบนเครื่องไว้ ไม่ทับ)
 */

export const BACKUP_FORMAT = "expense-tracker-backup";
export const BACKUP_VERSION = 1;

export interface BackupCategoryRow {
  id: number;
  name: string;
  created_at: string;
  updated_at: string;
}

export interface BackupTransactionRow {
  id: number;
  amount: number;
  type: "income" | "expense";
  category_id: number | null;
  date: string;
  note: string | null;
  payment_method: string | null;
  client_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface BackupKeywordRow {
  id: number;
  keyword: string;
  category_id: number;
  updated_at: string;
}

export interface BackupPayload {
  format: string;
  version: number;
  exported_at: string;
  data: {
    categories: BackupCategoryRow[];
    transactions: BackupTransactionRow[];
    keyword_categories: BackupKeywordRow[];
  };
}

export class BackupError extends Error {}

export async function buildBackupPayload(db: LocalDb, exportedAt: string): Promise<BackupPayload> {
  const [categories, transactions, keywordCategories] = await Promise.all([
    db.getAllAsync<BackupCategoryRow>(
      "SELECT id, name, created_at, updated_at FROM categories ORDER BY id"
    ),
    db.getAllAsync<BackupTransactionRow>(
      `SELECT id, amount, type, category_id, date, note, payment_method, client_id, created_at, updated_at
       FROM transactions ORDER BY id`
    ),
    db.getAllAsync<BackupKeywordRow>(
      "SELECT id, keyword, category_id, updated_at FROM keyword_categories ORDER BY id"
    ),
  ]);
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exported_at: exportedAt,
    data: { categories, transactions, keyword_categories: keywordCategories },
  };
}

/** parse + ตรวจรูปร่างไฟล์ import — คืน BackupPayload หรือ throw BackupError */
export function parseBackupPayload(text: string): BackupPayload {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new BackupError("ไฟล์ไม่ใช่ JSON ที่อ่านได้");
  }
  const payload = parsed as BackupPayload;
  if (
    !payload ||
    payload.format !== BACKUP_FORMAT ||
    payload.version !== BACKUP_VERSION ||
    !payload.data ||
    !Array.isArray(payload.data.categories) ||
    !Array.isArray(payload.data.transactions) ||
    !Array.isArray(payload.data.keyword_categories)
  ) {
    throw new BackupError("ไฟล์สำรองไม่ตรงรูปแบบที่แอปรองรับ");
  }
  return payload;
}

export interface ImportResult {
  categoriesAdded: number;
  categoriesMatched: number;
  transactionsAdded: number;
  transactionsSkipped: number;
  keywordsAdded: number;
  keywordsSkipped: number;
}

export async function applyBackup(db: LocalDb, payload: BackupPayload): Promise<ImportResult> {
  const result: ImportResult = {
    categoriesAdded: 0,
    categoriesMatched: 0,
    transactionsAdded: 0,
    transactionsSkipped: 0,
    keywordsAdded: 0,
    keywordsSkipped: 0,
  };

  const existingCategories = await db.getAllAsync<{ id: number; name: string }>(
    "SELECT id, name FROM categories"
  );
  const idByName = new Map(existingCategories.map((c) => [c.name, c.id]));
  const idMap = new Map<number, number>();
  for (const category of payload.data.categories) {
    const matched = idByName.get(category.name);
    if (matched !== undefined) {
      idMap.set(category.id, matched);
      result.categoriesMatched += 1;
      continue;
    }
    const inserted = await db.runAsync(
      "INSERT INTO categories (name, created_at, updated_at) VALUES (?, ?, ?)",
      [category.name, category.created_at, category.updated_at]
    );
    idMap.set(category.id, inserted.lastInsertRowId);
    idByName.set(category.name, inserted.lastInsertRowId);
    result.categoriesAdded += 1;
  }

  const mapCategory = (categoryId: number | null): number | null =>
    categoryId === null ? null : (idMap.get(categoryId) ?? null);

  for (const tx of payload.data.transactions) {
    if (tx.client_id) {
      const byClientId = await db.getAllAsync(
        "SELECT 1 FROM transactions WHERE client_id = ?",
        [tx.client_id]
      );
      if (byClientId.length > 0) {
        result.transactionsSkipped += 1;
        continue;
      }
    }
    const byNaturalKey = await db.getAllAsync(
      `SELECT 1 FROM transactions
       WHERE amount = ? AND type = ? AND date = ?
         AND COALESCE(note, '') = ? AND COALESCE(created_at, '') = ?`,
      [
        tx.amount,
        tx.type,
        tx.date,
        tx.note ?? "",
        tx.created_at ?? "",
      ]
    );
    if (byNaturalKey.length > 0) {
      result.transactionsSkipped += 1;
      continue;
    }
    await db.runAsync(
      `INSERT INTO transactions
         (amount, type, category_id, date, note, payment_method, client_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        tx.amount,
        tx.type === "income" ? "income" : "expense",
        mapCategory(tx.category_id),
        tx.date,
        tx.note,
        tx.payment_method ?? null,
        tx.client_id ?? null,
        tx.created_at,
        tx.updated_at,
      ]
    );
    result.transactionsAdded += 1;
  }

  for (const keyword of payload.data.keyword_categories) {
    const categoryId = mapCategory(keyword.category_id);
    if (categoryId === null) {
      result.keywordsSkipped += 1;
      continue;
    }
    const existing = await db.getAllAsync(
      "SELECT 1 FROM keyword_categories WHERE keyword = ?",
      [keyword.keyword]
    );
    if (existing.length > 0) {
      result.keywordsSkipped += 1;
      continue;
    }
    await db.runAsync(
      "INSERT INTO keyword_categories (keyword, category_id, updated_at) VALUES (?, ?, ?)",
      [keyword.keyword, categoryId, keyword.updated_at]
    );
    result.keywordsAdded += 1;
  }

  return result;
}

/**
 * NiSK converter (AC5) — แถวจาก DB backup ของ server (schema ตรง db/migrations/) →
 * BackupPayload เดียวกับไฟล์ export ของแอป แล้ว import ผ่าน applyBackup ทางเดียวกัน
 * หน่วยคงเป็นสตางค์ทั้งต้นทาง-ปลายทาง (schema เดียวกัน) — ไม่มีการแปลงค่า
 */
export interface NiiskRawRows {
  categories: BackupCategoryRow[];
  transactions: BackupTransactionRow[];
  keyword_categories: BackupKeywordRow[];
}

export function convertNiiskRows(rows: NiiskRawRows, exportedAt: string): BackupPayload {
  for (const category of rows.categories) {
    if (typeof category.name !== "string" || !category.name) {
      throw new BackupError("DB ต้นทางเสียหาย: หมวดไม่มีชื่อ");
    }
  }
  for (const tx of rows.transactions) {
    if (!Number.isInteger(tx.amount) || tx.amount <= 0) {
      throw new BackupError("DB ต้นทางเสียหาย: จำนวนเงินไม่ถูกต้อง (หน่วยสตางค์)");
    }
    if (tx.type !== "income" && tx.type !== "expense") {
      throw new BackupError("DB ต้นทางเสียหาย: ประเภทรายการไม่ถูกต้อง");
    }
    if (typeof tx.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(tx.date)) {
      throw new BackupError("DB ต้นทางเสียหาย: รูปแบบวันที่ไม่ถูกต้อง");
    }
  }
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exported_at: exportedAt,
    data: {
      categories: rows.categories,
      transactions: rows.transactions,
      keyword_categories: rows.keyword_categories,
    },
  };
}
