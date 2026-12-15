/**
 * Store บนเครื่อง (local-first — ADR-0003) — flow เดิมของ server (app/api/*)
 * ย้ายมารันบน IndexedDB ทั้งหมด ตรง logic ของ mobile store (W1, native-archive)
 * - จดด่วน: parse ด้วย parser ตัวเดิม (lib/parser.ts) + ทายหมวดจากตารางเรียนรู้
 * - แก้รายการ: update + เรียนรู้ keyword ตรง logic เดิม (filter/churn guard)
 *   + เรียนโน้ตทั้งประโยคเป็นคำใหม่ (มติ W1 ที่ Ash รับรอง — มติ 8)
 * - หน่วยยอดเป็นบาท; client_id (UUID) ใช้ dedupe ตอน import/restore
 */

import { DEFAULT_CATEGORIES, DEFAULT_KEYWORDS } from "@/db/seed";
import { sumBaht } from "@/lib/amount";
import {
  count,
  getAll,
  getAllRange,
  getDb,
  get,
  getSetting,
  put,
  setSetting,
  withStores,
} from "@/lib/idb";
import { monthBounds, todayBangkok } from "@/lib/datetime";
import type { KeywordMapping } from "@/lib/parser";
import { parseQuickEntry } from "@/lib/parser";
import type { CategoryRow, TransactionRow } from "@/lib/idb";
import { SEED_FLAG } from "@/lib/flags";

export type TransactionType = "income" | "expense";

export interface Category {
  id: number;
  name: string;
}

export interface TransactionWithCategory {
  id: number;
  amount: number;
  type: TransactionType;
  category_id: number | null;
  category_name: string | null;
  date: string;
  note: string | null;
  client_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface TodaySummary {
  income: number;
  expense: number;
  balance: number;
}

export interface RowCounts {
  transactions: number;
  categories: number;
  keywordCategories: number;
}

export class StoreError extends Error {}

export function newClientId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `tx-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

const MAX_NOTE_LENGTH = 500;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/* ---------- seed ครั้งแรก (ฐานข้อมูลเปล่า — learning ต้องทำงานได้ตั้งแต่แรก, มติ 8) ---------- */

export async function ensureSeeded(): Promise<void> {
  if ((await getSetting(SEED_FLAG)) === "1") return;
  const existing = await count("categories");
  if (existing === 0) {
    const now = new Date().toISOString();
    const nameToId = new Map<string, number>();
    await withStores(["categories", "keyword_categories"], "readwrite", async (stores) => {
      for (const name of DEFAULT_CATEGORIES) {
        const id = (await reqPut(stores.categories, {
          name,
          created_at: now,
          updated_at: now,
        })) as number;
        nameToId.set(name, id);
      }
      for (const [categoryName, keywords] of Object.entries(DEFAULT_KEYWORDS)) {
        const categoryId = nameToId.get(categoryName);
        if (categoryId === undefined) continue;
        for (const keyword of keywords) {
          await reqPut(stores.keyword_categories, {
            keyword,
            category_id: categoryId,
            updated_at: now,
          });
        }
      }
    });
  }
  await setSetting(SEED_FLAG, "1");
}

function reqPut(store: IDBObjectStore, value: unknown): Promise<IDBValidKey> {
  return new Promise((resolve, reject) => {
    const r = store.put(value);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

function reqGet<T>(store: IDBObjectStore, key: IDBValidKey): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const r = store.get(key);
    r.onsuccess = () => resolve(r.result as T | undefined);
    r.onerror = () => reject(r.error);
  });
}

/* ---------- reads ---------- */

function withCategory(
  tx: TransactionRow,
  categories: Map<number, string>
): TransactionWithCategory {
  return {
    id: tx.id!,
    amount: tx.amount,
    type: tx.type,
    category_id: tx.category_id,
    category_name: tx.category_id !== null ? categories.get(tx.category_id) ?? null : null,
    date: tx.date,
    note: tx.note,
    client_id: tx.client_id,
    created_at: tx.created_at,
    updated_at: tx.updated_at,
  };
}

export async function listTransactions(): Promise<TransactionWithCategory[]> {
  const [txs, cats] = await Promise.all([
    getAll<TransactionRow>("transactions"),
    getAll<CategoryRow>("categories"),
  ]);
  const nameById = new Map(cats.map((c) => [c.id!, c.name]));
  return txs
    .map((t) => withCategory(t, nameById))
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
}

/**
 * อ่านเฉพาะช่วงวันที่ (แผนวันหน้าต่างเดือนของ /list และ /review)
 * — query บน index `date` ด้วย IDBKeyRange ไม่โหลดทั้งตาราง
 * ลำดับเดิมของ list: วันใหม่→เก่า แล้ว id ใหม่→เก่าภายในวันเดียวกัน
 */
export async function listTransactionsBetween(
  start: string,
  end: string
): Promise<TransactionWithCategory[]> {
  const [txs, cats] = await Promise.all([
    getAllRange<TransactionRow>(
      "transactions",
      "date",
      IDBKeyRange.bound(start, end, false, false)
    ),
    getAll<CategoryRow>("categories"),
  ]);
  const nameById = new Map(cats.map((c) => [c.id!, c.name]));
  return txs
    .map((t) => withCategory(t, nameById))
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
}

/** รายการของเดือน YYYY-MM (Asia/Bangkok) เท่านั้น */
export async function listTransactionsByMonth(
  month: string
): Promise<TransactionWithCategory[]> {
  const { start, end } = monthBounds(month);
  return listTransactionsBetween(start, end);
}

export async function listTransactionsByDate(
  date: string
): Promise<TransactionWithCategory[]> {
  const all = await listTransactions();
  return all.filter((t) => t.date === date);
}

export async function getTransaction(
  id: number
): Promise<TransactionWithCategory | null> {
  const [tx, cats] = await Promise.all([
    get<TransactionRow>("transactions", id),
    getAll<CategoryRow>("categories"),
  ]);
  if (!tx) return null;
  return withCategory(tx, new Map(cats.map((c) => [c.id!, c.name])));
}

export async function listCategories(): Promise<Category[]> {
  const cats = await getAll<CategoryRow>("categories");
  return cats
    .map((c) => ({ id: c.id!, name: c.name }))
    .sort((a, b) => a.id - b.id);
}

export async function listKeywords(): Promise<KeywordMapping[]> {
  const rows = await getAll<{
    keyword: string;
    category_id: number;
    updated_at: string;
  }>("keyword_categories");
  return rows.map((r) => ({
    keyword: r.keyword,
    category_id: r.category_id,
    updated_at: r.updated_at,
  }));
}

export async function countRows(): Promise<RowCounts> {
  const [transactions, categories, keywordCategories] = await Promise.all([
    count("transactions"),
    count("categories"),
    count("keyword_categories"),
  ]);
  return { transactions, categories, keywordCategories };
}

export async function todaySummary(now: Date = new Date()): Promise<TodaySummary> {
  const date = todayBangkok(now);
  const rows = await listTransactionsByDate(date);
  const income = sumBaht(rows.filter((r) => r.type === "income").map((r) => r.amount));
  const expense = sumBaht(rows.filter((r) => r.type === "expense").map((r) => r.amount));
  return { income, expense, balance: income - expense };
}

/* ---------- keyword learning (ตรง logic เดิม — มติ 8 / AC6) ---------- */

/**
 * เรียนรู้จากโน้ต + หมวดที่ผู้ใช้เลือก:
 * - keyword ทั้งหมดในโน้ตที่อยู่ในตารางและ map หมวดต่างอยู่ → จำหมวดใหม่
 *   (filter `includes && category_id !== หมวดใหม่`; ข้ามคำที่ map หมวดนี้อยู่แล้ว
 *   = churn guard ไม่ตุ๋น updated_at ซึ่งเป็น tie-break ของ parser)
 * - ถ้าโน้ตยังไม่เป็น keyword เลย → เพิ่มโน้ตทั้งประโยคเป็นคำใหม่
 *   (มติ W1 ที่ Ash รับรอง — เครื่องใหม่เริ่มจากตารางเปล่าต้องเรียนเอง)
 */
export async function learnFromNote(
  note: string,
  categoryId: number
): Promise<void> {
  if (!note.trim()) return;
  const now = new Date().toISOString();
  const keywords = await listKeywords();
  const lowerNote = note.toLowerCase();
  await withStores(["keyword_categories"], "readwrite", async (stores) => {
    for (const k of keywords) {
      if (lowerNote.includes(k.keyword.toLowerCase()) && k.category_id !== categoryId) {
        await reqPut(stores.keyword_categories, {
          keyword: k.keyword,
          category_id: categoryId,
          updated_at: now,
        });
      }
    }
    const existing = await reqGet(stores.keyword_categories, note);
    if (!existing) {
      await reqPut(stores.keyword_categories, {
        keyword: note,
        category_id: categoryId,
        updated_at: now,
      });
    }
  });
}

/* ---------- writes ---------- */

export interface QuickEntryResult {
  id: number;
  amount: number;
  type: TransactionType;
  category_id: number | null;
  category_name: string | null;
  date: string;
  note: string | null;
}

/** จดด่วน (ตรง POST /api/quick-entry เดิม) — parse → ทายหมวด → insert ในเครื่อง */
export async function quickEntry(
  text: string,
  type: TransactionType = "expense",
  now: Date = new Date()
): Promise<QuickEntryResult> {
  await ensureSeeded();
  const trimmed = text.trim();
  if (!trimmed) throw new StoreError("กรุณาพิมพ์รายการ");
  const parsed = parseQuickEntry(trimmed, await listKeywords(), now);
  if (parsed.amountSatang === null || parsed.amountSatang <= 0) {
    throw new StoreError("ไม่พบจำนวนเงิน — พิมพ์จำนวนนำหน้า เช่น 60 กาแฟ");
  }
  const amount = parsed.amountSatang / 100;
  // token วัน (`เมื่อวาน`/ชื่อวัน) ในบรรทัด → ใช้วันที่ resolve แทน today (ATLA-858)
  const date = parsed.dateToken?.date ?? todayBangkok(now);
  const createdAt = now.toISOString();
  const row: TransactionRow = {
    amount,
    type,
    category_id: parsed.predictedCategoryId,
    date,
    note: parsed.note || null,
    client_id: newClientId(),
    created_at: createdAt,
    updated_at: createdAt,
  };
  const id = (await put("transactions", row)) as number;
  const cats = await getAll<CategoryRow>("categories");
  const nameById = new Map(cats.map((c) => [c.id!, c.name]));
  return {
    id,
    amount,
    type,
    category_id: row.category_id,
    category_name: row.category_id !== null ? nameById.get(row.category_id) ?? null : null,
    date,
    note: row.note,
  };
}

export interface TransactionUpdateInput {
  amount: number;
  type: TransactionType;
  category_id: number | null;
  date: string;
  note: string | null;
}

/** แก้รายการ (ตรง PATCH /api/transactions/[id] เดิม) — update แล้วเรียนรู้ keyword */
export async function updateTransaction(
  id: number,
  input: TransactionUpdateInput
): Promise<TransactionWithCategory> {
  if (typeof input.amount !== "number" || !Number.isFinite(input.amount) || input.amount <= 0) {
    throw new StoreError("จำนวนเงินต้องเป็นจำนวนบวก");
  }
  if (input.type !== "income" && input.type !== "expense") {
    throw new StoreError("ประเภทต้องเป็น income หรือ expense");
  }
  if (input.category_id !== null) {
    const cats = await getAll<CategoryRow>("categories");
    if (!cats.some((c) => c.id === input.category_id)) {
      throw new StoreError("ไม่พบหมวดนี้");
    }
  }
  if (typeof input.date !== "string" || !DATE_RE.test(input.date)) {
    throw new StoreError("วันที่ต้องอยู่ในรูปแบบ YYYY-MM-DD");
  }
  const note = input.note === null ? null : input.note.trim() || null;
  if (note !== null && note.length > MAX_NOTE_LENGTH) {
    throw new StoreError(`โน้ตยาวเกินไป (สูงสุด ${MAX_NOTE_LENGTH} ตัวอักษร)`);
  }

  const existing = await getAll<TransactionRow>("transactions");
  const current = existing.find((t) => t.id === id);
  if (!current) throw new StoreError("ไม่พบรายการนี้");

  const updated: TransactionRow = {
    ...current,
    amount: input.amount,
    type: input.type,
    category_id: input.category_id,
    date: input.date,
    note,
    updated_at: new Date().toISOString(),
  };
  await put("transactions", updated);
  if (updated.category_id !== null && updated.note) {
    await learnFromNote(updated.note, updated.category_id);
  }
  const cats = await getAll<CategoryRow>("categories");
  return withCategory(updated, new Map(cats.map((c) => [c.id!, c.name])));
}

/** เพิ่มรายการจากค่าที่บันทึกไว้ — ใช้โดย undo ของการลบ (ATLA-822 polish) */
export async function createTransaction(input: {
  amount: number;
  type: TransactionType;
  category_id: number | null;
  date: string;
  note: string | null;
  client_id?: string | null;
  created_at?: string;
}): Promise<number> {
  await ensureSeeded();
  const nowIso = new Date().toISOString();
  const row: TransactionRow = {
    amount: input.amount,
    type: input.type,
    category_id: input.category_id,
    date: input.date,
    note: input.note,
    client_id: input.client_id ?? newClientId(),
    created_at: input.created_at ?? nowIso,
    updated_at: nowIso,
  };
  return (await put("transactions", row)) as number;
}

export async function deleteTransaction(id: number): Promise<boolean> {
  const all = await getAll<TransactionRow>("transactions");
  const current = all.find((t) => t.id === id);
  if (!current) return false;
  const db = await getDb();
  const tx = db.transaction("transactions", "readwrite");
  tx.objectStore("transactions").delete(id);
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  return true;
}

/** คืนแถวเดิมหลังเลิกทำการลบ (ATLA-998 กลุ่ม 3 · ADR-0005) — put ด้วย id เดิม ข้อมูลครบทุก field */
export async function restoreTransaction(tx: TransactionWithCategory): Promise<void> {
  const row: TransactionRow = {
    id: tx.id,
    amount: tx.amount,
    type: tx.type,
    category_id: tx.category_id,
    date: tx.date,
    note: tx.note,
    client_id: tx.client_id,
    created_at: tx.created_at,
    updated_at: tx.updated_at,
  };
  await put("transactions", row);
}