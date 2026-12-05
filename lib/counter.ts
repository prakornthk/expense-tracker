import { getSetting, setSetting } from "@/lib/idb";
import { todayBangkok } from "@/lib/datetime";

/** ตัวนับวันส่วนตัว (ATLA-888) — เก็บค่าใน settings store เดิม ไม่แตะ schema */
export const COUNTER_START_KEY = "counter_start_date";
export const COUNTER_TARGET_KEY = "counter_target_days";

export const COUNTER_START_DEFAULT = "2026-12-02";
export const COUNTER_TARGET_DEFAULT = 1800;

export interface CounterStats {
  dayNumber: number;
  percent: number;
  remaining: number;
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
}

/** อ่านค่าตั้งค่า — ไม่มี key / ค่าเสีย → ใช้ default (AC ข้อ 3) */
export async function loadCounterConfig(): Promise<CounterConfig> {
  const [rawStart, rawTarget] = await Promise.all([
    getSetting(COUNTER_START_KEY),
    getSetting(COUNTER_TARGET_KEY),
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
  return { startDate, targetDays };
}

export async function saveCounterConfig(config: CounterConfig): Promise<void> {
  await setSetting(COUNTER_START_KEY, config.startDate);
  await setSetting(COUNTER_TARGET_KEY, String(config.targetDays));
}

export function todayStats(config: CounterConfig, now: Date = new Date()): CounterStats {
  return counterStats(todayBangkok(now), config.startDate, config.targetDays);
}
