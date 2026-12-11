import { describe, expect, it } from "vitest";
import {
  COUNTER_DAILY_DEFAULT,
  COUNTER_START_DEFAULT,
  COUNTER_TARGET_DEFAULT,
  counterMoney,
  counterStats,
  diffCalendarDays,
  loadCounterConfig,
} from "@/lib/counter";
import { DB_VERSION } from "@/lib/idb";

describe("diffCalendarDays", () => {
  it("เทียบวันตรง ๆ", () => {
    expect(diffCalendarDays("2026-12-02", "2026-12-05")).toBe(3);
  });

  it("ข้ามเดือน", () => {
    expect(diffCalendarDays("2026-11-30", "2026-12-01")).toBe(1);
  });

  it("ข้ามปี (2025 → 2026)", () => {
    expect(diffCalendarDays("2025-12-31", "2026-01-01")).toBe(1);
  });

  it("ข้ามกุมภาพันธ์ปีอธิกสุรทิน", () => {
    expect(diffCalendarDays("2028-02-27", "2028-03-01")).toBe(3);
  });
});

describe("counterStats (สูตรล็อก AC ข้อ 3)", () => {
  it("วันนี้ 2026-12-05 เริ่ม 2026-12-02 เป้า 1,800 → วันที่ 4, 0%, คงเหลือ 1,796", () => {
    // ตัวอย่างล็อกจาก AC ข้อ 1 — นับรวมวันเริ่ม = วันที่ 1
    expect(counterStats("2026-12-05", "2026-12-02", 1800)).toEqual({
      dayNumber: 4,
      percent: 0,
      remaining: 1796,
    });
  });

  it("วันเริ่มเอง = วันที่ 1", () => {
    expect(counterStats("2026-12-02", "2026-12-02", 1800)).toEqual({
      dayNumber: 1,
      percent: 0,
      remaining: 1799,
    });
  });

  it("percent ปัดตามสูตร round(dayNumber / target × 100)", () => {
    // 19 ก.พ. = วันที่ 50 ของปี → 50/100 = 50%
    expect(counterStats("2026-02-19", "2026-01-01", 100)).toEqual({
      dayNumber: 50,
      percent: 50,
      remaining: 50,
    });
  });

  it("dayNumber ≥ target → วงเต็ม 100% คงเหลือ 0 ไม่ติดลบ (AC ข้อ 4)", () => {
    // วันที่ตรงขอบ 1800 วันพอดี — 2026-12-02 + 1799 วัน (คำนวณด้วย diffCalendarDays กันสไลป์)
    const boundary = new Date(Date.UTC(2026, 11, 2) + 1799 * 86_400_000)
      .toISOString()
      .slice(0, 10);
    expect(diffCalendarDays("2026-12-02", boundary)).toBe(1799);
    expect(counterStats(boundary, "2026-12-02", 1800)).toEqual({
      dayNumber: 1800,
      percent: 100,
      remaining: 0,
    });
    // เกินเป้าไปแล้ว → คงที่ 100 / 0 ไม่ overflow
    const beyond = new Date(Date.UTC(2026, 11, 2) + 1900 * 86_400_000)
      .toISOString()
      .slice(0, 10);
    const stats = counterStats(beyond, "2026-12-02", 1800);
    expect(stats.percent).toBe(100);
    expect(stats.remaining).toBe(0);
    expect(stats.dayNumber).toBe(diffCalendarDays("2026-12-02", beyond) + 1);
  });

  it("วันนี้ก่อนวันเริ่ม → ตัวเลขไม่ติดลบ (clamp ที่ 0)", () => {
    const stats = counterStats("2026-12-01", "2026-12-02", 1800);
    expect(stats.dayNumber).toBe(0);
    expect(stats.percent).toBe(0);
    expect(stats.remaining).toBe(1800);
  });

  it("target ไม่ถูกต้อง (0 / ทศนิยม / ติดลบ) → ใช้ default 1,800", () => {
    expect(counterStats("2026-12-05", "2026-12-02", 0).remaining).toBe(1796);
    expect(counterStats("2026-12-05", "2026-12-02", 1.5).remaining).toBe(1796);
    expect(counterStats("2026-12-05", "2026-12-02", -5).remaining).toBe(1796);
  });
});

describe("loadCounterConfig", () => {
  it("ไม่มี key → default 2026-12-02 / 1,800 / 589 (AC ข้อ 3)", async () => {
    const config = await loadCounterConfig();
    expect(config).toEqual({
      startDate: COUNTER_START_DEFAULT,
      targetDays: COUNTER_TARGET_DEFAULT,
      dailyAmount: COUNTER_DAILY_DEFAULT,
    });
    expect(COUNTER_START_DEFAULT).toBe("2026-12-02");
    expect(COUNTER_TARGET_DEFAULT).toBe(1800);
  });
});

describe("ข้อล็อก schema", () => {
  it("DB_VERSION = 2 (ATLA-947 bump — store ev_sessions + migrate ผ่าน snapshot บังคับ)", () => {
    expect(DB_VERSION).toBe(2);
  });
});

describe("counterMoney (รอบ delta — ตัวนับเงินจากตาราง)", () => {
  const day4 = { dayNumber: 4, percent: 0, remaining: 1796 };

  it("วันที่ N = N × เงิน/วัน — default 589: จ่ายแล้ว 2,356 / เหลือ 1,057,844 / รวม 1,060,200", () => {
    expect(counterMoney(day4, 1800, 589)).toEqual({
      paid: 4 * 589,
      remaining: 1796 * 589,
      total: 1800 * 589,
    });
    expect(1800 * 589).toBe(1_060_200);
    expect(1796 * 589).toBe(1_057_844);
  });

  it("เกินเป้า → เหลือ 0 ไม่ติดลบ (จ่ายแล้วคงตามตาราง)", () => {
    const stats = { dayNumber: 1801, percent: 100, remaining: 0 };
    const money = counterMoney(stats, 1800, 589);
    expect(money.paid).toBe(1801 * 589);
    expect(money.remaining).toBe(0);
    expect(money.total).toBe(1_060_200);
  });

  it("วันที่ 0 → จ่ายแล้ว 0", () => {
    expect(counterMoney({ dayNumber: 0, percent: 0, remaining: 1800 }, 1800, 589).paid).toBe(0);
  });

  it("เงิน/วัน ไม่ถูกต้อง (0 / ติดลบ / NaN) → ใช้ default 589", () => {
    expect(counterMoney(day4, 1800, 0).total).toBe(1_060_200);
    expect(counterMoney(day4, 1800, -5).total).toBe(1_060_200);
    expect(counterMoney(day4, 1800, NaN).total).toBe(1_060_200);
    expect(COUNTER_DAILY_DEFAULT).toBe(589);
  });
});
