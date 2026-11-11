import { todayBangkok } from "@/lib/datetime";
import type { TransactionWithCategory } from "@/lib/types";

/**
 * ยอดวันนี้สำหรับ widget + จอหลัก — นิยามเดียวกับเว็บ:
 * SUM(amount) ของ transactions ที่ date == วันนี้ Asia/Bangkok แยกตามประเภท
 * (หน่วยสตางค์ — ตัวเลขเดียวกับที่เว็บแสดง)
 */
export interface TodaySummary {
  /** YYYY-MM-DD Asia/Bangkok ที่ยอดนี้อ้างถึง */
  date: string;
  expenseSatang: number;
  incomeSatang: number;
}

export function summarizeToday(
  transactions: Pick<TransactionWithCategory, "date" | "type" | "amount">[],
  today: string = todayBangkok()
): TodaySummary {
  let expenseSatang = 0;
  let incomeSatang = 0;
  for (const tx of transactions) {
    if (tx.date !== today) continue;
    if (tx.type === "expense") expenseSatang += tx.amount;
    else incomeSatang += tx.amount;
  }
  return { date: today, expenseSatang, incomeSatang };
}

/**
 * แปลจำนวนเงินหน่วยบาทตามที่พิมพ์ ("60", "45.50", "1,250.75") เป็นสตางค์
 * ตรง flow ของเว็บ (app/(app)/transactions/page.tsx handleEdit) — ไม่ถูกต้องคืน null
 */
export function parseAmountBahtToSatang(input: string): number | null {
  const amount = Math.round(Number.parseFloat(input.replace(/,/g, "")) * 100);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return amount;
}
