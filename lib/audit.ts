import { listTransactions } from "@/lib/transactions";
import { getMonthSummary, getCategoryBreakdown, monthBounds, addMonths } from "@/lib/dashboard";
import type { MonthSummary, TransactionWithCategory } from "@/lib/types";

/** หมวด "อื่นๆ" — รายการที่ตกหมวดนี้ถือว่าควรทบทวน */
export const OTHER_CATEGORY_NAME = "อื่นๆ";

/** สัดส่วนจำนวนเงินที่ยังถือว่า "ใกล้กัน" — ต่างกันได้ไม่เกิน 5% ของยอดที่มากกว่า */
export const AMOUNT_CLOSE_RATIO = 0.05;
/** จำนวนวันที่ยังถือว่า "ใกล้กัน" */
export const MAX_DATE_DIFF_DAYS = 2;
/** คะแนนความคล้ายของโน้ตขั้นต่ำที่ถือว่า "โน้ตคล้ายกัน" (0–1) */
export const MIN_NOTE_SIMILARITY = 0.8;

function amountClose(aSatang: number, bSatang: number): boolean {
  const larger = Math.max(Math.abs(aSatang), Math.abs(bSatang));
  if (larger === 0) return true;
  return Math.abs(aSatang - bSatang) / larger <= AMOUNT_CLOSE_RATIO;
}

function dateDiffDays(a: string, b: string): number {
  const [ay, am, ad] = a.split("-").map(Number);
  const [by, bm, bd] = b.split("-").map(Number);
  return Math.round(
    (Date.UTC(ay, am - 1, ad) - Date.UTC(by, bm - 1, bd)) / 86_400_000
  );
}

export function normalizeNote(note: string | null): string {
  if (note === null) return "";
  return note.trim().toLowerCase().replace(/\s+/g, " ");
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const curr = [i];
    for (let j = 1; j <= b.length; j++) {
      curr[j] = Math.min(
        prev[j] + 1,
        curr[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
    prev = curr;
  }
  return prev[b.length];
}

/** ความคล้ายของโน้ต 0–1 (โน้ตว่างทั้งคู่ = เหมือนกันสมบูรณ์ — เกณฑ์จำนวน+วันที่จะเป็นตัวตัดสิน) */
export function noteSimilarity(a: string | null, b: string | null): number {
  const na = normalizeNote(a);
  const nb = normalizeNote(b);
  if (!na && !nb) return 1;
  if (!na || !nb) return 0;
  const maxLen = Math.max(na.length, nb.length);
  return 1 - levenshtein(na, nb) / maxLen;
}

export interface DuplicatePair {
  a: TransactionWithCategory;
  b: TransactionWithCategory;
  amountDiffSatang: number;
  dateDiffDays: number;
  noteSimilarity: number;
}

export function isDuplicatePair(
  a: TransactionWithCategory,
  b: TransactionWithCategory
): boolean {
  return (
    amountClose(a.amount, b.amount) &&
    Math.abs(dateDiffDays(a.date, b.date)) <= MAX_DATE_DIFF_DAYS &&
    noteSimilarity(a.note, b.note) >= MIN_NOTE_SIMILARITY
  );
}

/** จับคู่รายการที่น่าจะซ้ำกัน (จำนวนใกล้กัน + วันที่ใกล้กัน + โน้ตคล้ายกัน) */
export function findDuplicatePairs(
  transactions: TransactionWithCategory[] = listTransactions()
): DuplicatePair[] {
  const pairs: DuplicatePair[] = [];
  for (let i = 0; i < transactions.length; i++) {
    for (let j = i + 1; j < transactions.length; j++) {
      const a = transactions[i];
      const b = transactions[j];
      if (!isDuplicatePair(a, b)) continue;
      pairs.push({
        a,
        b,
        amountDiffSatang: Math.abs(a.amount - b.amount),
        dateDiffDays: Math.abs(dateDiffDays(a.date, b.date)),
        noteSimilarity: noteSimilarity(a.note, b.note),
      });
    }
  }
  return pairs.sort(
    (x, y) => x.dateDiffDays - y.dateDiffDays || y.noteSimilarity - x.noteSimilarity
  );
}

/** รายการที่ควรตรวจ: ไม่มีหมวด หรือตกหมวด "อื่นๆ" */
export function isUncategorized(t: TransactionWithCategory): boolean {
  return t.category_id === null || t.category_name === OTHER_CATEGORY_NAME;
}

export function listUncategorizedTransactions(
  transactions: TransactionWithCategory[] = listTransactions()
): TransactionWithCategory[] {
  return transactions.filter(isUncategorized);
}

export function filterByMonth(
  transactions: TransactionWithCategory[],
  month: string
): TransactionWithCategory[] {
  const { start, end } = monthBounds(month);
  return transactions.filter((t) => t.date >= start && t.date <= end);
}

export interface MonthlyReview {
  month: string;
  prevMonth: string;
  summary: MonthSummary;
  prevSummary: MonthSummary;
  breakdown: ReturnType<typeof getCategoryBreakdown>;
  prevBreakdown: ReturnType<typeof getCategoryBreakdown>;
  duplicates: DuplicatePair[];
  uncategorized: TransactionWithCategory[];
}

/** หน้าทบทวนรายเดือน: สรุปเดือนนั้น + เทียบเดือนก่อน + จุดที่ควรตรวจ */
export function getMonthlyReview(month: string): MonthlyReview {
  const transactions = listTransactions();
  const prevMonth = reviewPrevMonth(month);
  return {
    month,
    prevMonth,
    summary: getMonthSummary(month),
    prevSummary: getMonthSummary(prevMonth),
    breakdown: getCategoryBreakdown(month),
    prevBreakdown: getCategoryBreakdown(prevMonth),
    duplicates: findDuplicatePairs(filterByMonth(transactions, month)),
    uncategorized: listUncategorizedTransactions(
      filterByMonth(transactions, month)
    ),
  };
}

/** เดือนก่อนหน้าของหน้าทบทวน */
export function reviewPrevMonth(month: string): string {
  return addMonths(month, -1);
}
