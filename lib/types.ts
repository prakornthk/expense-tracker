/**
 * Type กลางที่ใช้ได้ทั้ง server และ client (import แบบ type-only เท่านั้น)
 * — แยกออกจาก repo layer เพื่อไม่ให้ฝั่ง client ต้องอ้าง better-sqlite3
 */

export interface Category {
  id: number;
  name: string;
  created_at: string;
  updated_at: string;
}

export interface CategoryWithUsage extends Category {
  transaction_count: number;
}

export type TransactionType = "income" | "expense";

export interface Transaction {
  id: number;
  /** หน่วยสตางค์ (1/100 THB) */
  amount: number;
  type: TransactionType;
  category_id: number | null;
  /** YYYY-MM-DD ตามปฏิทิน Asia/Bangkok */
  date: string;
  note: string | null;
  /** id ฝั่ง client จากการ sync จด offline — null ถ้าจดออนไลน์ปกติ */
  client_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface TransactionWithCategory extends Transaction {
  category_name: string | null;
}

export interface MonthSummary {
  /** YYYY-MM */
  month: string;
  incomeSatang: number;
  expenseSatang: number;
  /** = รับ − จ่าย (หน่วยสตางค์) */
  balanceSatang: number;
}
