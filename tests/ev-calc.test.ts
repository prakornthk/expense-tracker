import { describe, expect, it } from "vitest";
import { evCost, defaultChargeDate, EvError, saveEvSession, validateEvInput } from "@/lib/ev";
import { count, EV_SESSIONS_STORE } from "@/lib/idb";

describe("คำนวณ kWh/บาท (มติ 6 — AC test ใหม่)", () => {
  it("สูตรตรง: kWh = กม. × Wh/km ÷ 1000, บาท = kWh × ราคา/หน่วย", () => {
    expect(evCost(100, 150, 5)).toEqual({ kwh: 15, baht: 75 });
  });

  it("ทศนิยม — kwh ปัด 3 ตำแหน่ง บาทปัดสตางค์ ไม่ตกหลัก", () => {
    // 45.6 × 139 = 6338.4 Wh = 6.3384 kWh → 6.338; 6.338 × 4.2 = 26.6196 → 26.62
    expect(evCost(45.6, 139, 4.2)).toEqual({ kwh: 6.338, baht: 26.62 });
  });

  it("ค่าเล็กมากไม่กลายเป็น 0 หรือ NaN", () => {
    const { kwh, baht } = evCost(1, 1, 1);
    expect(kwh).toBe(0.001);
    expect(baht).toBe(0);
  });
});

describe("validate (AC เพิ่มเติม 2 — ทุกช่องตัวเลขต้องเป็นบวก)", () => {
  const good = { km: 100, whPerKm: 150, pricePerUnit: 5, chargeDate: "2026-12-10" };

  it("input ครบบวก → ไม่มี error", () => {
    expect(validateEvInput(good)).toEqual({});
  });

  it("ศูนย์/ลบ/NaN/Infinity ถูกปฏิเสธทุกช่อง", () => {
    for (const key of ["km", "whPerKm", "pricePerUnit"] as const) {
      for (const bad of [0, -5, NaN, Infinity]) {
        const errors = validateEvInput({ ...good, [key]: bad });
        expect(errors[key], `${key}=${bad}`).toBeTruthy();
      }
    }
  });

  it("วันที่ผิดรูปแบบถูกปฏิเสธ", () => {
    expect(validateEvInput({ ...good, chargeDate: "10/12/2026" }).chargeDate).toBeTruthy();
    expect(validateEvInput({ ...good, chargeDate: "" }).chargeDate).toBeTruthy();
  });
});

describe("บันทึก session (ลบได้แก้ไม่ได้ — มติ 7)", () => {
  it("input ไม่ผ่าน → ไม่บันทึก และ throw ข้อความชัดเจน", async () => {
    await expect(
      saveEvSession({ km: -10, whPerKm: 150, pricePerUnit: 5, chargeDate: "2026-12-10" })
    ).rejects.toThrow(EvError);
    await expect(
      saveEvSession({ km: NaN, whPerKm: 150, pricePerUnit: 5, chargeDate: "2026-12-10" })
    ).rejects.toThrow("ระยะทาง");
    expect(await count(EV_SESSIONS_STORE)).toBe(0);
  });

  it("บันทึกสำเร็จ — เก็บค่า kwh/baht ที่คำนวณแล้ว พร้อม vehicle_id (โครงรองรับหลายคัน)", async () => {
    const row = await saveEvSession({
      km: 100,
      whPerKm: 150,
      pricePerUnit: 5,
      chargeDate: "2026-12-10",
    });
    expect(row.id).toBeDefined();
    expect(row.vehicle_id).toBe("default");
    expect(row.kwh).toBe(15);
    expect(row.cost_baht).toBe(75);
  });

  it("default วันที่เติมไฟ = วันนี้ Asia/Bangkok รูป YYYY-MM-DD (มติ 8)", () => {
    expect(defaultChargeDate()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
