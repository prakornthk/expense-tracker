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

/*
 * ยอด ≥ 1 ล้าน ย่อเป็นหน่วย "ล้าน"/"พันล้าน" (ATLA-822 polish) — ยอดเต็มบาท
 * ทำ hero 44px และสดมภ์ยอดล้น card คืนรูปแบบ ฿9.99 ล้าน ตามที่ critique สั่ง
 */
export function formatBahtCompact(
  value: number,
  opts?: { decimals?: boolean }
): string {
  const abs = Math.abs(value);
  if (abs >= 1e9) return `${formatBaht(value / 1e9, { decimals: true })} พันล้าน`;
  if (abs >= 1e6) return `${formatBaht(value / 1e6, { decimals: true })} ล้าน`;
  return formatBaht(value, opts);
}

/** แยกส่วนหน่วย (ล้าน/พันล้าน) ออกจากตัวเลข — ไว้จัดแยกสีเหมือนทศนิยม */
export function splitBahtCompact(value: number): { num: string; unit: string } {
  const compact = formatBahtCompact(value, { decimals: true });
  const m = compact.match(/^(.*?) ((?:พัน)?ล้าน)$/u);
  if (!m) return { num: compact, unit: "" };
  return { num: m[1], unit: ` ${m[2]}` };
}
