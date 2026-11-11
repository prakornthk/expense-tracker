import type { TransactionWithCategory } from "@/lib/types";

/**
 * รายการด่วน (AC4.1): รายการวันนี้ (Asia/Bangkok) ทั้งหมด + เติมด้วยรายการย้อนหลัง
 * จนครบ limit — เรียงใหม่ → เก่า (date มาก → น้อย, ภายในวันเดียวกันเอา created_at ใหม่ก่อน)
 */
export function selectRecentTransactions(
  transactions: TransactionWithCategory[],
  today: string,
  limit: number
): TransactionWithCategory[] {
  const sorted = [...transactions].sort((a, b) =>
    a.date === b.date ? b.created_at.localeCompare(a.created_at) : b.date.localeCompare(a.date)
  );
  const todays = sorted.filter((tx) => tx.date === today);
  const older = sorted
    .filter((tx) => tx.date !== today)
    .slice(0, Math.max(0, limit - todays.length));
  return [...todays, ...older].slice(0, limit);
}
