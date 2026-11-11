import { describe, expect, it } from "vitest";

import type { TransactionWithCategory } from "@/lib/types";
import { selectRecentTransactions } from "@/lib/recent";

const TODAY = "2026-11-10";

function tx(id: number, date: string, createdAt: string): Pick<TransactionWithCategory, "id" | "date" | "created_at"> {
  return { id, date, created_at: createdAt };
}

describe("selectRecentTransactions (AC4.1 รายการวันนี้ + ย้อนหลัง N รายการ)", () => {
  it("เอารายการวันนี้ทั้งหมดก่อน แล้วเติมรายการเก่าจนครบ limit เรียงใหม่ → เก่า", () => {
    const list = [
      tx(1, "2026-11-08", "2026-11-08T03:00:00Z"),
      tx(2, TODAY, "2026-11-10T01:00:00Z"),
      tx(3, "2026-11-09", "2026-11-09T03:00:00Z"),
      tx(4, TODAY, "2026-11-10T07:00:00Z"),
    ];
    const result = selectRecentTransactions(list as TransactionWithCategory[], TODAY, 3);
    expect(result.map((t) => t.id)).toEqual([4, 2, 3]);
  });

  it("วันนี้เกิน limit → โชว์เฉพาะวันนี้ ตัดที่เก่าสุดของวันนี้", () => {
    const list = [
      tx(1, TODAY, "2026-11-10T01:00:00Z"),
      tx(2, TODAY, "2026-11-10T05:00:00Z"),
      tx(3, TODAY, "2026-11-10T03:00:00Z"),
      tx(4, "2026-11-09", "2026-11-09T03:00:00Z"),
    ];
    const result = selectRecentTransactions(list as TransactionWithCategory[], TODAY, 2);
    expect(result.map((t) => t.id)).toEqual([2, 3]);
  });

  it("ไม่มีรายการวันนี้ → ย้อนหลังเต็ม limit", () => {
    const list = [
      tx(1, "2026-11-08", "2026-11-08T03:00:00Z"),
      tx(2, "2026-11-09", "2026-11-09T03:00:00Z"),
    ];
    const result = selectRecentTransactions(list as TransactionWithCategory[], TODAY, 5);
    expect(result.map((t) => t.id)).toEqual([2, 1]);
  });

  it("ไม่แก้ array เดิม (sort บนสำเนา)", () => {
    const list = [tx(1, "2026-11-08", "2026-11-08T03:00:00Z"), tx(2, TODAY, "2026-11-10T01:00:00Z")];
    selectRecentTransactions(list as TransactionWithCategory[], TODAY, 10);
    expect(list.map((t) => t.id)).toEqual([1, 2]);
  });
});
