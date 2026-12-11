import { getSetting, setSetting } from "@/lib/idb";
import { todayBangkok } from "@/lib/datetime";

/** ตัวนับวันส่วนตัว (ATLA-888) — เก็บค่าใน settings store เดิม ไม่แตะ schema */
export const COUNTER_START_KEY = "counter_start_date";
export const COUNTER_TARGET_KEY = "counter_target_days";
export const COUNTER_DAILY_KEY = "counter_daily_amount";

// ค่า generic เท่านั้น — ห้ามใส่ค่า config จริงของผู้ใช้ตรงนี้ (โค้ดเป็น public ตั้งแต่ ATLA-981)
export const COUNTER_START_DEFAULT = "2026-12-01";
export const COUNTER_TARGET_DEFAULT = 365;
export const COUNTER_DAILY_DEFAULT = 300;

export interface CounterStats {
  dayNumber: number;
  percent: number;
  remaining: number;
}

/** ตัวเลขเงินจากตาราง (รอบ delta) — สมมติจ่ายครบทุกวัน: วันที่ N = N × เงิน/วัน */
export interface CounterMoney {
  paid: number;
  remaining: number;
  total: number;
}

/** จำนวนวันแบบปฏิทิน (YYYY-MM-DD ทั้งคู่) — เทียบทาง UTC จาก date parts ตรงปฏิทินเสมอ */
export function diffCalendarDays(from: string, to: string): number {
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  const fromMs = Date.UTC(fy, fm - 1, fd);
  const toMs = Date.UTC(ty, tm - 1, td);
  return Math.round((toMs - fromMs) / 86_400_000);
}

/**
 * สูตรล็อก (AC ข้อ 3, ATLA-888): นับรวมวันเริ่ม = วันที่ 1
 * dayNumber = floor((วันนี้ − วันเริ่ม) / 1 วัน) + 1
 */
export function counterStats(
  today: string,
  startDate: string,
  targetDays: number
): CounterStats {
  const target =
    Number.isInteger(targetDays) && targetDays > 0
      ? targetDays
      : COUNTER_TARGET_DEFAULT;
  const dayNumber = Math.max(0, diffCalendarDays(startDate, today) + 1);
  const percent = Math.min(100, Math.max(0, Math.round((dayNumber / target) * 100)));
  const remaining = Math.max(0, target - dayNumber);
  return { dayNumber, percent, remaining };
}

export interface CounterConfig {
  startDate: string;
  targetDays: number;
  dailyAmount: number;
}

function validDaily(v: number): boolean {
  return Number.isFinite(v) && v > 0;
}

/** อ่านค่าตั้งค่า — ไม่มี key / ค่าเสีย → ใช้ default (AC ข้อ 3) */
export async function loadCounterConfig(): Promise<CounterConfig> {
  const [rawStart, rawTarget, rawDaily] = await Promise.all([
    getSetting(COUNTER_START_KEY),
    getSetting(COUNTER_TARGET_KEY),
    getSetting(COUNTER_DAILY_KEY),
  ]);
  const startDate =
    rawStart !== null && /^\d{4}-\d{2}-\d{2}$/.test(rawStart)
      ? rawStart
      : COUNTER_START_DEFAULT;
  const parsedTarget = rawTarget === null ? NaN : Number(rawTarget);
  const targetDays =
    Number.isInteger(parsedTarget) && parsedTarget > 0
      ? parsedTarget
      : COUNTER_TARGET_DEFAULT;
  const parsedDaily = rawDaily === null ? NaN : Number(rawDaily);
  const dailyAmount = validDaily(parsedDaily)
    ? parsedDaily
    : COUNTER_DAILY_DEFAULT;
  return { startDate, targetDays, dailyAmount };
}

export async function saveCounterConfig(config: CounterConfig): Promise<void> {
  await setSetting(COUNTER_START_KEY, config.startDate);
  await setSetting(COUNTER_TARGET_KEY, String(config.targetDays));
  await setSetting(COUNTER_DAILY_KEY, String(config.dailyAmount));
}

/** ยอดเงินจากตาราง — จ่ายแล้ว = dayNumber × เงิน/วัน, เหลือ clamp ไม่ติดลบ */
export function counterMoney(
  stats: CounterStats,
  targetDays: number,
  dailyAmount: number
): CounterMoney {
  const target =
    Number.isInteger(targetDays) && targetDays > 0
      ? targetDays
      : COUNTER_TARGET_DEFAULT;
  const daily = validDaily(dailyAmount) ? dailyAmount : COUNTER_DAILY_DEFAULT;
  const total = target * daily;
  const paid = stats.dayNumber * daily;
  return {
    paid,
    remaining: Math.max(0, total - paid),
    total,
  };
}

export function todayStats(config: CounterConfig, now: Date = new Date()): CounterStats {
  return counterStats(todayBangkok(now), config.startDate, config.targetDays);
}
