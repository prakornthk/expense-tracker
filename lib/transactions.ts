import { getDb } from "@/lib/db";
import type { TransactionType, TransactionWithCategory } from "@/lib/types";

const SELECT_WITH_CATEGORY = `
  SELECT t.id, t.amount, t.type, t.category_id, t.date, t.note, t.created_at, t.updated_at, t.client_id,
         c.name AS category_name
  FROM transactions t
  LEFT JOIN categories c ON c.id = t.category_id
`;

export function getTransactionByClientId(clientId: string): TransactionWithCategory | undefined {
  return getDb()
    .prepare(`${SELECT_WITH_CATEGORY} WHERE t.client_id = ?`)
    .get(clientId) as TransactionWithCategory | undefined;
}

export function listTransactions(): TransactionWithCategory[] {
  return getDb()
    .prepare(`${SELECT_WITH_CATEGORY} ORDER BY t.date DESC, t.id DESC`)
    .all() as TransactionWithCategory[];
}

export function getTransaction(id: number): TransactionWithCategory | undefined {
  return getDb()
    .prepare(`${SELECT_WITH_CATEGORY} WHERE t.id = ?`)
    .get(id) as TransactionWithCategory | undefined;
}

export interface CreateTransactionInput {
  /** หน่วยสตางค์ */
  amount: number;
  type: TransactionType;
  category_id: number | null;
  date: string;
  note: string | null;
  /** id ฝั่ง client (จด offline) — sync ส่งซ้ำได้โดยไม่สร้างแถวใหม่ */
  client_id?: string | null;
  /** เวลาที่จดจริง (ISO) — ใช้ตอน sync รายการที่จดค้าง offline */
  created_at?: string | null;
}

export function createTransaction(input: CreateTransactionInput): TransactionWithCategory {
  const db = getDb();
  if (input.client_id) {
    // idempotent: sync ส่ง client_id เดิมซ้ำ → คืนแถวเดิม (ไม่มีรายการซ้ำหลัง sync)
    const existing = getTransactionByClientId(input.client_id);
    if (existing) return existing;
  }
  const now = input.created_at ?? new Date().toISOString();
  const result = db
    .prepare(
      `INSERT INTO transactions (amount, type, category_id, date, note, created_at, updated_at, client_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      input.amount,
      input.type,
      input.category_id,
      input.date,
      input.note,
      now,
      now,
      input.client_id ?? null
    );
  return getTransaction(Number(result.lastInsertRowid))!;
}

export interface UpdateTransactionInput {
  amount: number;
  type: TransactionType;
  category_id: number | null;
  date: string;
  note: string | null;
}

export function updateTransaction(
  id: number,
  input: UpdateTransactionInput
): TransactionWithCategory | undefined {
  const db = getDb();
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE transactions SET amount = ?, type = ?, category_id = ?, date = ?, note = ?, updated_at = ?
     WHERE id = ?`
  ).run(input.amount, input.type, input.category_id, input.date, input.note, now, id);
  return getTransaction(id);
}

export function deleteTransaction(id: number): boolean {
  const result = getDb().prepare("DELETE FROM transactions WHERE id = ?").run(id);
  return result.changes > 0;
}
