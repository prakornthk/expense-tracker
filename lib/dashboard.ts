import { getDb } from "@/lib/db";
import { listTransactions } from "@/lib/transactions";
import { todayBangkok } from "@/lib/datetime";
import type { MonthSummary, TransactionWithCategory } from "@/lib/types";

/** เดือนปัจจุบันแบบ YYYY-MM ตามปฏิทิน Asia/Bangkok (ไม่ใช่ UTC) */
export function currentMonthBangkok(now: Date = new Date()): string {
  return todayBangkok(now).slice(0, 7);
}

/** เลื่อนเดือน YYYY-MM ไป delta เดือน (รองรับข้ามปี) — ไม่ใช้ Date เพื่อเลี่ยง timezone drift */
export function addMonths(month: string, delta: number): string {
  const [year, mon] = month.split("-").map(Number);
  const total = year * 12 + (mon - 1) + delta;
  const newYear = Math.floor(total / 12);
  const newMon = (total % 12) + 1;
  return `${String(newYear).padStart(4, "0")}-${String(newMon).padStart(2, "0")}`;
}

export function monthBounds(month: string): { start: string; end: string } {
  const start = `${month}-01`;
  const nextMonth = addMonths(month, 1);
  const [year, mon] = nextMonth.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, mon - 1, 0)).getUTCDate();
  return { start, end: `${month}-${String(lastDay).padStart(2, "0")}` };
}

/** รายชื่อ n เดือนล่าสุด เรียงเก่า → ใหม่ โดยเดือนสุดท้ายคือ endMonth */
export function lastNMonths(endMonth: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => addMonths(endMonth, i - (n - 1)));
}

function sumByType(month: string, type: "income" | "expense"): number {
  const { start, end } = monthBounds(month);
  const row = getDb()
    .prepare(
      `SELECT COALESCE(SUM(amount), 0) AS total FROM transactions
       WHERE type = ? AND date >= ? AND date <= ?`
    )
    .get(type, start, end) as { total: number };
  return row.total;
}

export function getMonthSummary(month: string): MonthSummary {
  const incomeSatang = sumByType(month, "income");
  const expenseSatang = sumByType(month, "expense");
  return {
    month,
    incomeSatang,
    expenseSatang,
    balanceSatang: incomeSatang - expenseSatang,
  };
}

export interface CategoryBreakdownRow {
  category_id: number | null;
  category_name: string | null;
  expenseSatang: number;
}

/** รายจ่ายตามหมวดของเดือน เรียงมาก → น้อย (รวมหมวด "อื่นๆ" และรายการไม่มีหมวด) */
export function getCategoryBreakdown(month: string): CategoryBreakdownRow[] {
  const { start, end } = monthBounds(month);
  return getDb()
    .prepare(
      `SELECT t.category_id, c.name AS category_name,
              COALESCE(SUM(t.amount), 0) AS expenseSatang
       FROM transactions t
       LEFT JOIN categories c ON c.id = t.category_id
       WHERE t.type = 'expense' AND t.date >= ? AND t.date <= ?
       GROUP BY t.category_id, c.name
       ORDER BY expenseSatang DESC, t.category_id IS NOT NULL DESC`
    )
    .all(start, end) as CategoryBreakdownRow[];
}

export function getMonthlyTrend(endMonth: string, months = 6): MonthSummary[] {
  return lastNMonths(endMonth, months).map((month) => getMonthSummary(month));
}

export function getRecentTransactions(limit: number): TransactionWithCategory[] {
  return listTransactions().slice(0, limit);
}

export function getTopExpenses(month: string, limit: number): TransactionWithCategory[] {
  const { start, end } = monthBounds(month);
  return getDb()
    .prepare(
      `SELECT t.id, t.amount, t.type, t.category_id, t.date, t.note, t.created_at, t.updated_at,
              c.name AS category_name
       FROM transactions t
       LEFT JOIN categories c ON c.id = t.category_id
       WHERE t.type = 'expense' AND t.date >= ? AND t.date <= ?
       ORDER BY t.amount DESC, t.date DESC, t.id DESC
       LIMIT ?`
    )
    .all(start, end, limit) as TransactionWithCategory[];
}
