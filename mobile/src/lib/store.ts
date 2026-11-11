import { todayBangkok } from "@/lib/datetime";
import type { KeywordMapping } from "@/lib/parser";
import { parseQuickEntry } from "@/lib/parser";
import type {
  Category,
  QuickEntryResult,
  TransactionType,
  TransactionUpdateInput,
  TransactionWithCategory,
} from "@/lib/types";
import type { LocalDb } from "@/lib/db";

/**
 * Store บนเครื่อง (local-first, ADR-0002) — flow เดิมของ server (app/api/*) ย้ายมารันในแอป
 * - จดด่วน: parse ด้วย parser ตัวเดิม + ทายหมวดจากตารางเรียนรู้ใน SQLite บนเครื่อง
 * - แก้รายการ: update + เรียนรู้ keyword เหมือน PATCH /api/transactions/[id] (learnKeywordsFromNote)
 * - จดทุกครั้งมี client_id (UUID) → import ย้ายเครื่อง/สำรอง dedupe ได้ idempotent
 */

export class StoreError extends Error {}

export function newClientId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `tx-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

const SELECT_WITH_CATEGORY = `
  SELECT t.id, t.amount, t.type, t.category_id, t.date, t.note, t.created_at, t.updated_at, t.client_id,
         c.name AS category_name
  FROM transactions t
  LEFT JOIN categories c ON c.id = t.category_id
`;

export async function listTransactions(db: LocalDb): Promise<TransactionWithCategory[]> {
  return db.getAllAsync<TransactionWithCategory>(
    `${SELECT_WITH_CATEGORY} ORDER BY t.date DESC, t.id DESC`
  );
}

export async function listTransactionsByDate(
  db: LocalDb,
  date: string
): Promise<TransactionWithCategory[]> {
  return db.getAllAsync<TransactionWithCategory>(
    `${SELECT_WITH_CATEGORY} WHERE t.date = ? ORDER BY t.id DESC`,
    [date]
  );
}

async function getTransaction(
  db: LocalDb,
  id: number
): Promise<TransactionWithCategory | null> {
  const rows = await db.getAllAsync<TransactionWithCategory>(
    `${SELECT_WITH_CATEGORY} WHERE t.id = ?`,
    [id]
  );
  return rows[0] ?? null;
}

export async function listCategories(db: LocalDb): Promise<Category[]> {
  return db.getAllAsync<Category>("SELECT id, name FROM categories ORDER BY id");
}

export async function listKeywords(db: LocalDb): Promise<KeywordMapping[]> {
  return db.getAllAsync<KeywordMapping>(
    "SELECT keyword, category_id, updated_at FROM keyword_categories ORDER BY keyword"
  );
}

/**
 * เรียนรู้จากการแก้ (ตรง lib/keywords.ts learnKeywordsFromNote ของ server):
 * - keyword ทั้งหมดในโน้ตที่อยู่ในตารางและ map หมวดต่างอยู่ → จำหมวดใหม่ + ตุ๋น updated_at
 *   (ข้าม keyword ที่ map หมวดนี้อยู่แล้ว — ไม่ churn updated_at ซึ่งเป็น tie-break ของ parser)
 * - ส่วนที่ต่างจาก server: ถ้าโน้ตยังไม่เป็น keyword เลย ให้เพิ่มโน้ตทั้งบรรทัดเป็น keyword ใหม่
 *   — server เริ่มจากตารางเรียนรู้ที่ seed มาจากข้อมูล production แล้ว แต่เครื่องใหม่เริ่มจาก
 *   seed เปล่า ต้องเรียนจากการใช้ของผู้ใช้เอง (AC3.2) — เพิ่มโน้ตทั้งบรรทัดเป็นคำเดียว
 *   เป็นทางเลือกที่อนุรักษ์นิยมสุด (match เฉพาะถ้อยคำเดิม ไม่เดาเกิน)
 */
export async function learnFromNote(
  db: LocalDb,
  note: string,
  categoryId: number
): Promise<void> {
  if (!note.trim()) return;
  const now = new Date().toISOString();
  const keywords = await listKeywords(db);
  const lowerNote = note.toLowerCase();
  for (const k of keywords) {
    if (lowerNote.includes(k.keyword.toLowerCase()) && k.category_id !== categoryId) {
      await db.runAsync(
        "UPDATE keyword_categories SET category_id = ?, updated_at = ? WHERE keyword = ?",
        [categoryId, now, k.keyword]
      );
    }
  }
  const existing = await db.getAllAsync(
    "SELECT 1 FROM keyword_categories WHERE keyword = ?",
    [note]
  );
  if (existing.length === 0) {
    await db.runAsync(
      "INSERT INTO keyword_categories (keyword, category_id, updated_at) VALUES (?, ?, ?)",
      [note, categoryId, now]
    );
  }
}

/** จดด่วน (ตรง POST /api/quick-entry ของ server) — parse → ทายหมวด → insert ในเครื่อง */
export async function quickEntry(
  db: LocalDb,
  text: string,
  type: TransactionType = "expense",
  now: Date = new Date()
): Promise<QuickEntryResult> {
  const trimmed = text.trim();
  if (!trimmed) throw new StoreError("กรุณาพิมพ์รายการ");
  const parsed = parseQuickEntry(trimmed, await listKeywords(db));
  if (parsed.amountSatang === null || parsed.amountSatang <= 0) {
    throw new StoreError("ไม่พบจำนวนเงิน — พิมพ์จำนวนนำหน้า เช่น 60 กาแฟ");
  }
  const date = todayBangkok(now);
  const createdAt = now.toISOString();
  const result = await db.runAsync(
    `INSERT INTO transactions (amount, type, category_id, date, note, created_at, updated_at, client_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      parsed.amountSatang,
      type,
      parsed.predictedCategoryId,
      date,
      parsed.note || null,
      createdAt,
      createdAt,
      newClientId(),
    ]
  );
  const created = await getTransaction(db, result.lastInsertRowId);
  if (!created) throw new StoreError("บันทึกไม่สำเร็จ");
  return {
    id: created.id,
    amount: created.amount,
    type: created.type,
    category_id: created.category_id,
    category_name: created.category_name,
    date: created.date,
    note: created.note,
  };
}

/**
 * แก้รายการ (ตรง PATCH /api/transactions/[id]) — update แล้วเรียนรู้ keyword
 * จากโน้ต+หมวดใหม่ (หมวดไม่ null และโน้ตไม่ว่าง เหมือน server flow เดิม)
 */
const MAX_NOTE_LENGTH = 500;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** ตรวจ input แก้รายการ — กติกาเดียวกับ validateTransactionBody ของ server */
function validateUpdateInput(
  db: LocalDb,
  input: TransactionUpdateInput
): Promise<void> {
  return (async () => {
    if (
      typeof input.amount !== "number" ||
      !Number.isInteger(input.amount) ||
      input.amount <= 0
    ) {
      throw new StoreError("จำนวนเงินต้องเป็นจำนวนบวก");
    }
    if (input.type !== "income" && input.type !== "expense") {
      throw new StoreError("ประเภทต้องเป็น income หรือ expense");
    }
    if (input.category_id !== null) {
      const rows = await db.getAllAsync(
        "SELECT 1 FROM categories WHERE id = ?",
        [input.category_id]
      );
      if (rows.length === 0) throw new StoreError("ไม่พบหมวดนี้");
    }
    if (typeof input.date !== "string" || !DATE_RE.test(input.date)) {
      throw new StoreError("วันที่ต้องอยู่ในรูปแบบ YYYY-MM-DD");
    }
    if (input.note !== null && input.note.trim().length > MAX_NOTE_LENGTH) {
      throw new StoreError(`โน้ตยาวเกินไป (สูงสุด ${MAX_NOTE_LENGTH} ตัวอักษร)`);
    }
  })();
}

/**
 * แก้รายการ (ตรง PATCH /api/transactions/[id]) — update แล้วเรียนรู้ keyword
 * จากโน้ต+หมวดใหม่ (หมวดไม่ null และโน้ตไม่ว่าง เหมือน server flow เดิม)
 */
export async function updateTransaction(
  db: LocalDb,
  id: number,
  input: TransactionUpdateInput
): Promise<TransactionWithCategory> {
  await validateUpdateInput(db, input);
  const existing = await getTransaction(db, id);
  if (!existing) throw new StoreError("ไม่พบรายการนี้");
  const now = new Date().toISOString();
  const note = input.note === null ? null : input.note.trim() || null;
  await db.runAsync(
    `UPDATE transactions SET amount = ?, type = ?, category_id = ?, date = ?, note = ?, updated_at = ?
     WHERE id = ?`,
    [input.amount, input.type, input.category_id, input.date, note, now, id]
  );
  const updated = await getTransaction(db, id);
  if (!updated) throw new StoreError("แก้ไขรายการไม่สำเร็จ");
  if (updated.category_id !== null && updated.note) {
    await learnFromNote(db, updated.note, updated.category_id);
  }
  return updated;
}

export async function deleteTransaction(db: LocalDb, id: number): Promise<boolean> {
  const result = await db.runAsync("DELETE FROM transactions WHERE id = ?", [id]);
  return result.changes > 0;
}

export interface RowCounts {
  transactions: number;
  categories: number;
  keywordCategories: number;
}

export async function countRows(db: LocalDb): Promise<RowCounts> {
  const counts = await db.getAllAsync<{
    transactions: number;
    categories: number;
    keyword_categories: number;
  }>(
    `SELECT
       (SELECT COUNT(*) FROM transactions) AS transactions,
       (SELECT COUNT(*) FROM categories) AS categories,
       (SELECT COUNT(*) FROM keyword_categories) AS keyword_categories`
  );
  return {
    transactions: counts[0]?.transactions ?? 0,
    categories: counts[0]?.categories ?? 0,
    keywordCategories: counts[0]?.keyword_categories ?? 0,
  };
}
