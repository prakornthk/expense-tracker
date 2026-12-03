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
