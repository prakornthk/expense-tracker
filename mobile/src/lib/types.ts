/**
 * Types กลางของแอป (เดิมอยู่ใน api.ts — ตัด server แล้วย้ายมาไว้ที่นี่)
 * รูปร่างตรงกับ schema server เดิม (db/migrations/) เพื่อ import ประวัติจาก NiSK ได้ตรง
 */

export type TransactionType = "income" | "expense";

/** id + ชื่อหมวด (ใช้ทั่วแอป) */
export interface Category {
  id: number;
  name: string;
}

/** ผลของจดด่วน — รูปร่างเดียวกับ QuickEntryResult เดิมของ server */
export interface QuickEntryResult {
  id: number;
  /** หน่วยสตางค์ (1/100 THB) */
  amount: number;
  type: TransactionType;
  category_id: number | null;
  category_name: string | null;
  date: string;
  note: string | null;
}

/** แถวรายการพร้อมชื่อหมวด (LEFT JOIN) — ตรง TransactionWithCategory ของเว็บ */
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

/** body ของการแก้รายการ — ตรง TransactionUpdateInput เดิมของ api.ts */
export interface TransactionUpdateInput {
  /** หน่วยสตางค์ */
  amount: number;
  type: TransactionType;
  category_id: number | null;
  date: string;
  note: string | null;
}

export function formatThb(satang: number): string {
  return new Intl.NumberFormat("th-TH", {
    style: "currency",
    currency: "THB",
  }).format(satang / 100);
}
