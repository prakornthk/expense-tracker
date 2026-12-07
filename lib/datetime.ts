const BANGKOK_TZ = "Asia/Bangkok";

/** วันที่วันนี้แบบ YYYY-MM-DD ตามปฏิทิน Asia/Bangkok (ไม่ใช่ UTC) */
export function todayBangkok(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: BANGKOK_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export const TIMEZONE = BANGKOK_TZ;

/* ---------- เดือน (ค่า date เก็บ YYYY-MM-DD ตามปฏิทิน Asia/Bangkok — เทียบเลขได้ตรง) ---------- */

/** เดือนปัจจุบันแบบ YYYY-MM ตามปฏิทิน Asia/Bangkok */
export function currentMonthBangkok(now: Date = new Date()): string {
  return todayBangkok(now).slice(0, 7);
}

/** ขอบเขตเดือน inclusive — start = 1, end = วันสุดท้ายจริงของเดือน (กุมภา/ปีอธิกสุรทินถูกต้อง) */
export function monthBounds(month: string): { start: string; end: string } {
  const [y, m] = month.split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return {
    start: `${month}-01`,
    end: `${month}-${String(lastDay).padStart(2, "0")}`,
  };
}

/** เลื่อนเดือน delta (-1 = เดือนก่อนหน้า, +1 = เดือนถัดไป) — ข้ามปีถูกต้อง */
export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** ป้างเดือนจาก YYYY-MM เช่น "ธ.ค. 2569" (ปี พ.ศ. ตรงรูปแบบ dateLabel ของจอรายการ) */
export function monthLabel(month: string): string {
  const [y, m] = month.split("-").map(Number);
  if (!y || !m) return month;
  return new Intl.DateTimeFormat("th-TH", {
    month: "short",
    year: "numeric",
  }).format(new Date(y, m - 1, 1));
}

/* ---------- วัน (token จดย้อน — ATLA-858) ---------- */

const WEEKDAY_SHORT_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

/** วันในสัปดาห์ของวันนี้ตามปฏิทิน Asia/Bangkok (0=อาทิตย์ … 6=เสาร์) */
export function bangkokDow(now: Date = new Date()): number {
  const short = new Intl.DateTimeFormat("en-US", {
    timeZone: BANGKOK_TZ,
    weekday: "short",
  }).format(now);
  const dow = WEEKDAY_SHORT_INDEX[short];
  if (dow === undefined) throw new Error(`weekday ไม่รู้จัก: ${short}`);
  return dow;
}

/**
 * เลื่อนวันที่ YYYY-MM-DD ตามปฏิทิน (delta ติดลบ = ย้อนหลัง)
 * Bangkok ไม่มี DST เลื่อนทาง UTC จาก date parts จึงตรงปฏิทินเสมอ
 */
export function addDaysBangkok(date: string, delta: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const shifted = new Date(Date.UTC(y, m - 1, d + delta));
  const mm = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(shifted.getUTCDate()).padStart(2, "0");
  return `${shifted.getUTCFullYear()}-${mm}-${dd}`;
}
