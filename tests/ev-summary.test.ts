import { describe, expect, it } from "vitest";
import {
  deleteEvSession,
  evMonthlySummary,
  getEvSession,
  groupEvSessionsByDate,
  listEvSessions,
  listEvSessionsByMonth,
  loadEvDefaults,
  saveEvSession,
} from "@/lib/ev";
import { countRows } from "@/lib/local-store";
import type { EvSessionRow } from "@/lib/idb";

async function seed(...rows: { km: number; wh: number; price: number; date: string }[]) {
  const saved: EvSessionRow[] = [];
  for (const r of rows) {
    saved.push(
      await saveEvSession({ km: r.km, whPerKm: r.wh, pricePerUnit: r.price, chargeDate: r.date })
    );
  }
  return saved;
}

describe("สรุปรายเดือน — ยึดวันที่เติมไฟ (มติ 8, AC เพิ่มเติม 3)", () => {
  it("session บันทึกย้อนหลังนับในเดือน 'วันที่เติมไฟ' ไม่ใช่เดือนที่กดบันทึก", async () => {
    // กดบันทึกวันนี้ (2026-12) แต่วันเติมไฟย้อนไปเดือน 11 — ต้องไปโผล่เดือน 11
    await seed(
      { km: 100, wh: 150, price: 5, date: "2026-11-15" },
      { km: 50, wh: 140, price: 4.2, date: "2026-11-28" }
    );
    const nov = await listEvSessionsByMonth("2026-11");
    const dec = await listEvSessionsByMonth("2026-12");
    expect(nov).toHaveLength(2);
    expect(dec).toHaveLength(0);

    const summary = evMonthlySummary("2026-11", nov);
    expect(summary.count).toBe(2);
    // 100×150/1000 = 15 kWh × ฿5 = ฿75; 50×140/1000 = 7 kWh × ฿4.2 = ฿29.40
    expect(summary.totalKm).toBe(150);
    expect(summary.totalKwh).toBe(22);
    expect(summary.totalBaht).toBe(104.4);
  });

  it("สรุป 4 ช่องครบ: จำนวนครั้ง / รวม กม. / รวม kWh / รวม บาท (มติ 9)", async () => {
    await seed(
      { km: 200, wh: 155, price: 4.5, date: "2026-12-01" },
      { km: 80.4, wh: 160, price: 4.5, date: "2026-12-05" },
      { km: 30, wh: 150, price: 5, date: "2026-12-09" }
    );
    const sessions = await listEvSessionsByMonth("2026-12");
    const s = evMonthlySummary("2026-12", sessions);
    expect(s.count).toBe(3);
    expect(s.totalKm).toBe(310.4);
    // 200×155/1000=31 kWh × ฿4.5 = ฿139.5; 80.4×160/1000=12.864 × ฿4.5 = ฿57.89; 30×150/1000=4.5 × ฿5 = ฿22.5
    expect(s.totalKwh).toBe(48.36);
    expect(s.totalBaht).toBe(219.89);
  });

  it("เดือนที่ไม่มี session → สรุปว่าง ไม่ NaN", async () => {
    await seed({ km: 100, wh: 150, price: 5, date: "2026-12-01" });
    const sessions = await listEvSessionsByMonth("2026-01");
    const s = evMonthlySummary("2026-01", sessions);
    expect(s).toEqual({ month: "2026-01", count: 0, totalKm: 0, totalKwh: 0, totalBaht: 0 });
  });
});

describe("ประวัติ session (มติ 7)", () => {
  it("ใหม่สุดบน — เรียงวันเติมไฟใหม่→เก่า แล้ว id ใหม่→เก่าภายในวันเดียวกัน", async () => {
    const [a, b, c, d] = await seed(
      { km: 10, wh: 150, price: 5, date: "2026-12-01" },
      { km: 20, wh: 150, price: 5, date: "2026-12-05" },
      { km: 30, wh: 150, price: 5, date: "2026-12-05" },
      { km: 40, wh: 150, price: 5, date: "2026-12-03" }
    );
    const all = await listEvSessions();
    expect(all.map((s) => s.id)).toEqual([c.id, b.id, d.id, a.id]);
    expect(all[0].charge_date).toBe("2026-12-05");
  });

  it("ลบได้ — ยืนยันแล้วหายจากประวัติ; ลบซ้ำคืน false", async () => {
    const [row] = await seed({ km: 100, wh: 150, price: 5, date: "2026-12-01" });
    expect(await deleteEvSession(row.id!)).toBe(true);
    expect(await getEvSession(row.id!)).toBeNull();
    expect(await listEvSessions()).toHaveLength(0);
    expect(await deleteEvSession(row.id!)).toBe(false);
  });
});

describe("จำค่า Wh/km + ราคา/หน่วยล่าสุด (มติ 6 — settings store เดิม)", () => {
  it("บันทึก session แล้วค่าล่าสุดกลายเป็น default ครั้งถัดไป", async () => {
    expect(await loadEvDefaults()).toEqual({ whPerKm: null, pricePerUnit: null });
    await saveEvSession({ km: 100, whPerKm: 137, pricePerUnit: 4.87, chargeDate: "2026-12-01" });
    expect(await loadEvDefaults()).toEqual({ whPerKm: 137, pricePerUnit: 4.87 });
    await saveEvSession({ km: 60, whPerKm: 142, pricePerUnit: 4.2, chargeDate: "2026-12-02" });
    expect(await loadEvDefaults()).toEqual({ whPerKm: 142, pricePerUnit: 4.2 });
  });
});

describe("จัดกลุ่มตามวันที่เติมไฟ (ใช้ทำรายงาน export)", () => {
  it("กลุ่มวันใหม่สุดบน — ยอดรวมต่อวันถูกต้อง", async () => {
    await seed(
      { km: 100, wh: 150, price: 5, date: "2026-12-01" },
      { km: 40, wh: 150, price: 5, date: "2026-12-05" },
      { km: 60, wh: 150, price: 5, date: "2026-12-05" }
    );
    const sessions = await listEvSessionsByMonth("2026-12");
    const groups = groupEvSessionsByDate(sessions);
    expect(groups.map((g) => g.date)).toEqual(["2026-12-05", "2026-12-01"]);
    expect(groups[0].sessions).toHaveLength(2);
    expect(groups[0].km).toBe(100);
    expect(groups[0].kwh).toBe(15);
    expect(groups[0].baht).toBe(75);
  });
});

describe("EV แยกสมบูรณ์จากสมุดรายจ่าย (มติ 3)", () => {
  it("บันทึก/ลบ session ไม่กระทบ transactions — ไม่โผล่ยอดสมุด", async () => {
    const before = await countRows();
    expect(before.transactions).toBe(0);
    const [row] = await seed({ km: 100, wh: 150, price: 5, date: "2026-12-01" });
    expect((await countRows()).transactions).toBe(0);
    await deleteEvSession(row.id!);
    expect((await countRows()).transactions).toBe(0);
  });
});
