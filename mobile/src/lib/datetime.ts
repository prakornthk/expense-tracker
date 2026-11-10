const BANGKOK_TZ = "Asia/Bangkok";

/** วันที่วันนี้แบบ YYYY-MM-DD ตามปฏิทิน Asia/Bangkok (ไม่ใช่ UTC) — ตรง lib/datetime.ts ของเว็บ */
export function todayBangkok(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: BANGKOK_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export const TIMEZONE = BANGKOK_TZ;
