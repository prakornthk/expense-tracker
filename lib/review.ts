/**
 * ตัวเลขการทบทวน (Review) — นิยามตายตัวตาม GLOSSARY.md:45-48
 * - สรุปเดือน: รับ/จ่าย/สุทธิ/จำนวนรายการ
 * - เทียบเดือนก่อน: ผลต่างบาท + % (เดือนก่อนยอด 0 → percent = null แสดง "—" ไม่หารศูนย์)
 * - รายการซ้ำ = คู่ที่จำนวนเงินเท่ากัน + หมวดเดียวกัน (null ถือเป็นกลุ่มเดียวกัน) + วันเดียวกัน
 * - ตกหมวด = category_id เป็น null หรืออยู่หมวด "อื่นๆ"
 * ฟังก์ชันล้วน (pure) — รับแถวที่ query มาแล้ว ไม่แตะ IDB เอง
 */
import { roundBaht, sumBaht } from "@/lib/amount";
import { monthBounds } from "@/lib/datetime";
import type { TransactionWithCategory } from "@/lib/local-store";

export interface MonthSummary {
  income: number;
  expense: number;
  net: number;
  count: number;
}

export interface MonthDiff {
  /** ผลต่างบาท (ปัจจุบัน − ก่อนหน้า) */
  value: number;
  /** % เปลี่ยนแปลง — เดือนก่อนเป็น 0 → null (แสดง "—") */
  percent: number | null;
}

export function summarizeMonth(
  rows: TransactionWithCategory[]
): MonthSummary {
  const income = sumBaht(rows.filter((r) => r.type === "income").map((r) => r.amount));
  const expense = sumBaht(rows.filter((r) => r.type === "expense").map((r) => r.amount));
  return { income, expense, net: roundBaht(income - expense), count: rows.length };
}

export function monthDiff(current: number, previous: number): MonthDiff {
  return {
    value: roundBaht(current - previous),
    percent: previous === 0 ? null : Math.round(((current - previous) / previous) * 1000) / 10,
  };
}

/** จับคู่รายการซ้ำทุกคู่ (combinations 2 ตัวต่อกลุ่ม) — กลุ่ม = amount + category (null รวมกลุ่มเดียวกัน) + วัน */
export function findDuplicatePairs(
  rows: TransactionWithCategory[]
): [TransactionWithCategory, TransactionWithCategory][] {
  const groups = new Map<string, TransactionWithCategory[]>();
  for (const row of rows) {
    const key = `${row.amount}|${row.category_id ?? "null"}|${row.date}`;
    const list = groups.get(key) ?? [];
    list.push(row);
    groups.set(key, list);
  }
  const pairs: [TransactionWithCategory, TransactionWithCategory][] = [];
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const sorted = [...list].sort((a, b) => a.id - b.id);
    for (let i = 0; i < sorted.length; i++) {
      for (let j = i + 1; j < sorted.length; j++) {
        pairs.push([sorted[i], sorted[j]]);
      }
    }
  }
  return pairs;
}

/** ตกหมวด = category_id null (หมวดถูกลบทิ้ง) หรือหมวด "อื่นๆ" */
export function findUncategorized(
  rows: TransactionWithCategory[]
): TransactionWithCategory[] {
  return rows
    .filter((r) => r.category_id === null || r.category_name === "อื่นๆ")
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
}

export interface CategoryTotal {
  name: string | null;
  income: number;
  expense: number;
  count: number;
}

/** ยอดต่อหมวด (null = ไม่มีหมวด) — เรียงจ่ายมาก→น้อย แล้วรับ มาก→น้อย */
export function categoryTotals(
  rows: TransactionWithCategory[]
): CategoryTotal[] {
  const map = new Map<number | null, CategoryTotal>();
  for (const row of rows) {
    const entry = map.get(row.category_id) ?? {
      name: row.category_id === null ? null : row.category_name,
      income: 0,
      expense: 0,
      count: 0,
    };
    if (row.type === "income") entry.income = roundBaht(entry.income + row.amount);
    else entry.expense = roundBaht(entry.expense + row.amount);
    entry.count += 1;
    map.set(row.category_id, entry);
  }
  return [...map.values()].sort(
    (a, b) => b.expense - a.expense || b.income - a.income
  );
}

/* ---------- กราฟจอทบทวน (ATLA-859) — pure aggregate จากแถวที่จอโหลดแล้ว ไม่แตะ IDB ---------- */

export interface CategoryExpenseBar {
  /** null = ไม่มีหมวด */
  name: string | null;
  expense: number;
}

/** แท่งกราฟรายจ่ายต่อหมวด — เฉพาะหมวดที่จ่าย > 0 เรียงมาก→น้อย (ตรง categoryTotals ทุกบาท) */
export function categoryExpenseBars(
  rows: TransactionWithCategory[]
): CategoryExpenseBar[] {
  return categoryTotals(rows)
    .filter((t) => t.expense > 0)
    .map((t) => ({ name: t.name, expense: t.expense }));
}

/**
 * แท่งกราฟรายจ่ายรายวัน — ครบทุกวัน 1 → วันสุดท้ายจริงของเดือน (monthBounds,
 * กุมภา/อธิกสุรทินถูกต้อง) วันไม่มีรายการ = 0 — ผลรวมทุกแท่ง = ยอดจ่ายเดือน
 */
export function dailyExpenseBars(
  rows: TransactionWithCategory[],
  month: string
): number[] {
  const { end } = monthBounds(month);
  const lastDay = Number(end.slice(8));
  const satang = new Array<number>(lastDay).fill(0);
  for (const row of rows) {
    if (row.type !== "expense") continue;
    const day = Number(row.date.slice(8));
    if (!Number.isInteger(day) || day < 1 || day > lastDay) continue;
    satang[day - 1] += Math.round(row.amount * 100);
  }
  return satang.map((s) => s / 100);
}

export interface CategoryCompareBar {
  /** null = ไม่มีหมวด */
  name: string | null;
  /** ยอดจ่ายเดือนที่เลือก */
  current: number;
  /** ยอดจ่ายเดือนก่อน (ไม่มี = 0 — ไม่หารศูนย์ที่จอ) */
  previous: number;
}

/** คู่แท่งเทียบเดือน — union หมวดจ่ายทั้งสองเดือน เรียงตามจ่ายเดือนที่เลือกมาก→น้อย */
export function categoryCompareBars(
  rows: TransactionWithCategory[],
  prevRows: TransactionWithCategory[]
): CategoryCompareBar[] {
  const map = new Map<
    number | null,
    { name: string | null; currentSatang: number; prevSatang: number }
  >();
  const entryFor = (row: TransactionWithCategory) => {
    const entry = map.get(row.category_id) ?? {
      name: row.category_id === null ? null : row.category_name,
      currentSatang: 0,
      prevSatang: 0,
    };
    map.set(row.category_id, entry);
    return entry;
  };
  for (const row of rows) {
    if (row.type !== "expense") continue;
    entryFor(row).currentSatang += Math.round(row.amount * 100);
  }
  for (const row of prevRows) {
    if (row.type !== "expense") continue;
    entryFor(row).prevSatang += Math.round(row.amount * 100);
  }
  return [...map.values()]
    .filter((e) => e.currentSatang > 0 || e.prevSatang > 0)
    .map((e) => ({
      name: e.name,
      current: e.currentSatang / 100,
      previous: e.prevSatang / 100,
    }))
    .sort((a, b) => b.current - a.current || b.previous - a.previous);
}
