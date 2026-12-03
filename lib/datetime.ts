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
