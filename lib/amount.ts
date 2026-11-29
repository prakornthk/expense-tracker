/**
 * หน่วยเงินของแอป = บาท (ตัวเลขปกติ) — สตางค์มีแค่ตอนอ่าน backup DB เก่า
 * (÷100 เกิดที่ lib/import-nisk.ts เท่านั้น — มติ 7)
 */

/** สตางค์ → บาท (backup เก่าเก็บ INTEGER สตางค์) */
export function satangToBaht(satang: number): number {
  return satang / 100;
}

/** ปัดเป็น 2 ตำแหน่ง — กัน float เวลาบวกลบบาท */
export function roundBaht(value: number): number {
  return Math.round(value * 100) / 100;
}

/** รวมยอดชุดบาทแบบไม่ตกหลัก (รวมเป็นสตางค์ก่อนแล้วหารกลับ) */
export function sumBaht(values: number[]): number {
  const totalSatang = values.reduce((acc, v) => acc + Math.round(v * 100), 0);
  return totalSatang / 100;
}

/** ฿1,234.56 — จำนวนเงินบาทสำหรับแสดงผล (tabular-nums อยู่ที่ class .tnum) */
export function formatBaht(value: number, opts?: { decimals?: boolean }): string {
  const decimals = opts?.decimals ?? false;
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals ? 2 : 0,
    maximumFractionDigits: decimals ? 2 : 2,
  }).format(value);
}
