import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * การ์ด 3 — หน้าต่างเดือนของ /list + ตัวเลขการทบทวน (การ์ด 2)
 * mock getAll/getAllRange จริง (เก็บ implementation เดิม) เพื่อพิสูจน์ว่า
 * เส้นทางเดือน query บน index `date` ไม่โหลดทั้งตารางด้วย getAll
 */
vi.mock("@/lib/idb", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/idb")>();
  return {
    ...actual,
    getAll: vi.fn(actual.getAll),
    getAllRange: vi.fn(actual.getAllRange),
  };
});

import { getAll, getAllRange } from "@/lib/idb";
import {
  createTransaction,
  listTransactionsByMonth,
} from "@/lib/local-store";
import { currentMonthBangkok, monthBounds, shiftMonth } from "@/lib/datetime";

beforeEach(() => {
  vi.mocked(getAll).mockClear();
  vi.mocked(getAllRange).mockClear();
});

describe("หน้าต่างเดือน — query บน index date ไม่โหลดทั้งตาราง (AC2, AC5)", () => {
  it("seed ครบ 3 เดือน แต่ listTransactionsByMonth คืนเฉพาะเดือนที่ถาม", async () => {
    const foodId = 1; // seed หมวดแรก — ใช้ id ตรง ๆ ไม่พึ่ง ensureSeeded
    await createTransaction({ amount: 100, type: "expense", category_id: foodId, date: "2026-10-15", note: "ต.ค." });
    await createTransaction({ amount: 200, type: "expense", category_id: foodId, date: "2026-11-30", note: "พ.ย." });
    await createTransaction({ amount: 60, type: "expense", category_id: foodId, date: "2026-12-01", note: "เก่า" });
    await createTransaction({ amount: 45, type: "expense", category_id: foodId, date: "2026-12-03", note: "ใหม่" });
    await createTransaction({ amount: 70, type: "expense", category_id: foodId, date: "2027-01-01", note: "ปีหน้า" });

    const rows = await listTransactionsByMonth("2026-12");
    expect(rows.map((r) => [r.date, r.amount])).toEqual([
      ["2026-12-03", 45],
      ["2026-12-01", 60],
    ]);
  });

  it("เส้นทางนี้ไม่เรียก getAll('transactions') เลย — query เดินบน index date", async () => {
    await createTransaction({ amount: 60, type: "expense", category_id: null, date: "2026-12-03", note: null });
    await listTransactionsByMonth("2026-12");

    const transactionGetAlls = vi
      .mocked(getAll)
      .mock.calls.filter(([store]) => store === "transactions");
    expect(transactionGetAlls).toHaveLength(0);
    const rangeCalls = vi.mocked(getAllRange).mock.calls.filter(([store]) => store === "transactions");
    expect(rangeCalls).toHaveLength(1);
    expect(rangeCalls[0][1]).toBe("date");
  });

  it("IDBKeyRange ผูกขอบเดือน inclusive ถูกต้อง", async () => {
    await listTransactionsByMonth("2026-12");
    const call = vi
      .mocked(getAllRange)
      .mock.calls.find(([store]) => store === "transactions")!;
    // browser ใช้ lowerBound/upperBound, fake-indexeddb ใช้ lower/upper — ยึดอย่างใดอย่างหนึ่ง
    const keyRange = call[2] as {
      lower?: IDBValidKey;
      upper?: IDBValidKey;
      lowerBound?: IDBValidKey;
      upperBound?: IDBValidKey;
      lowerOpen: boolean;
      upperOpen: boolean;
    };
    expect(keyRange.lowerBound ?? keyRange.lower).toBe("2026-12-01");
    expect(keyRange.upperBound ?? keyRange.upper).toBe("2026-12-31");
    expect(keyRange.lowerOpen).toBe(false);
    expect(keyRange.upperOpen).toBe(false);
  });

  it("โหลดเดือนก่อนหน้าต่อทีละเดือน — แต่ละ query ยัง scope เดือนเดียว (AC3)", async () => {
    await createTransaction({ amount: 60, type: "expense", category_id: null, date: "2026-12-01", note: null });
    await createTransaction({ amount: 90, type: "expense", category_id: null, date: "2026-11-20", note: null });
    await createTransaction({ amount: 120, type: "expense", category_id: null, date: "2026-10-05", note: null });

    expect((await listTransactionsByMonth("2026-12")).map((r) => r.amount)).toEqual([60]);
    expect((await listTransactionsByMonth("2026-11")).map((r) => r.amount)).toEqual([90]);
    expect((await listTransactionsByMonth("2026-10")).map((r) => r.amount)).toEqual([120]);
  });
});

describe("helper เดือน (Asia/Bangkok — ค่า YYYY-MM เทียบเลขได้ตรง)", () => {
  it("monthBounds — วันสุดท้ายจริงของเดือน รวมปีอธิกสุรทิน", () => {
    expect(monthBounds("2026-12")).toEqual({ start: "2026-12-01", end: "2026-12-31" });
    expect(monthBounds("2026-02")).toEqual({ start: "2026-02-01", end: "2026-02-28" });
    expect(monthBounds("2028-02")).toEqual({ start: "2028-02-01", end: "2028-02-29" });
  });

  it("shiftMonth — ข้ามปีถูกต้อง", () => {
    expect(shiftMonth("2026-12", -1)).toBe("2026-11");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(shiftMonth("2025-12", 1)).toBe("2026-01");
  });

  it("currentMonthBangkok — ตัดจากวันที่วันนี้ตามเขต Asia/Bangkok", () => {
    expect(currentMonthBangkok(new Date("2026-12-02T18:00:00Z"))).toBe("2026-12");
    expect(currentMonthBangkok(new Date("2025-12-31T18:00:00Z"))).toBe("2026-01");
  });
});
