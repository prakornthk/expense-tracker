import { todayBangkok } from "@/lib/datetime";

/** แสดงจำนวนเงิน THB จากหน่วยสตางค์ เช่น 6000 → ฿60.00 */
export function formatThb(satang: number): string {
  return new Intl.NumberFormat("th-TH", {
    style: "currency",
    currency: "THB",
  }).format(satang / 100);
}

/** ป้ายวันที่ (YYYY-MM-DD) — วันนี้ → "วันนี้", อื่น → เช่น "2 ธ.ค." */
export function dateLabel(date: string): string {
  if (date === todayBangkok()) return "วันนี้";
  const [y, m, d] = date.split("-").map(Number);
  const parsed = new Date(y, m - 1, d);
  if (Number.isNaN(parsed.getTime())) return date;
  return new Intl.DateTimeFormat("th-TH", {
    day: "numeric",
    month: "short",
    year: parsed.getFullYear() === new Date().getFullYear() ? undefined : "numeric",
  }).format(parsed);
}
