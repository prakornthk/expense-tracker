/**
 * โดเมนค่าเติมไฟ EV (ATLA-947) — แยกสมบูรณ์จากสมุดรายจ่าย (มติ 3)
 * - คำนวณสด: kWh = กม. × Wh/km ÷ 1000, บาท = kWh × ราคา/หน่วย (มติ 6)
 * - จำค่า Wh/km + ราคา/หน่วยล่าสุดใน settings store เดิม (ไม่กระทบ schema)
 * - session เก็บใน store ev_sessions — ไม่ลง transactions ทุกกรณี
 * - สรุปรายเดือนยึด "วันที่เติมไฟ" (charge_date) ไม่ใช่วันที่กดบันทึก (มติ 8)
 */

import { roundBaht } from "@/lib/amount";
import { monthBounds, todayBangkok } from "@/lib/datetime";
import {
  deleteRow,
  EV_SESSIONS_STORE,
  getAllRange,
  get,
  getSetting,
  put,
  setSetting,
} from "@/lib/idb";
import type { EvSessionRow } from "@/lib/idb";

/** มติ 1: v1 คันเดียว — ผูกด้วย vehicle_id ในทุกแถว/index เพื่อเพิ่มคันได้โดยไม่ migrate ใหม่ */
export const DEFAULT_VEHICLE_ID = "default";

export const EV_WH_PER_KM_KEY = "ev.last_wh_per_km";
export const EV_PRICE_PER_UNIT_KEY = "ev.last_price_per_unit";

/** E5 (ATLA-950) — EV page dispatch หลังบันทึก session สำเร็จ (bottom nav ใช้ pulse ไอคอน EV) */
export const EV_SESSION_SAVED_EVENT = "ev:session-saved";

export class EvError extends Error {}

export interface EvCost {
  kwh: number;
  baht: number;
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/** สูตรล็อก (มติ 6) — kwh ปัด 3 ตำแหน่ง แล้วคิดบาทจาก kwh นั้น ปัดสตางค์ */
export function evCost(km: number, whPerKm: number, pricePerUnit: number): EvCost {
  const kwh = round3((km * whPerKm) / 1000);
  const baht = roundBaht(kwh * pricePerUnit);
  return { kwh, baht };
}

export interface EvInput {
  km: number;
  whPerKm: number;
  pricePerUnit: number;
  chargeDate: string;
}

export type EvFieldErrors = Partial<Record<"km" | "whPerKm" | "pricePerUnit" | "chargeDate", string>>;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** AC เพิ่มเติม 2: ทุกช่องตัวเลขต้องเป็นบวก — ไม่ผ่านห้ามบันทึก และคำนวณสดไม่แสดงติดลบ/NaN */
export function validateEvInput(input: EvInput): EvFieldErrors {
  const errors: EvFieldErrors = {};
  if (!Number.isFinite(input.km) || input.km <= 0) {
    errors.km = "ระยะทางต้องเป็นจำนวนบวก";
  }
  if (!Number.isFinite(input.whPerKm) || input.whPerKm <= 0) {
    errors.whPerKm = "ประสิทธิภาพต้องเป็นจำนวนบวก";
  }
  if (!Number.isFinite(input.pricePerUnit) || input.pricePerUnit <= 0) {
    errors.pricePerUnit = "ราคาต่อหน่วยต้องเป็นจำนวนบวก";
  }
  if (!DATE_RE.test(input.chargeDate)) {
    errors.chargeDate = "วันที่ต้องอยู่ในรูปแบบ YYYY-MM-DD";
  }
  return errors;
}

/* ---------- ค่าที่จำไว้ (settings store เดิม — มติ 6) ---------- */

function positiveOrNull(raw: string | null): number | null {
  if (raw === null) return null;
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? value : null;
}

/** ค่า default ครั้งถัดไป — ไม่มี/ค่าเสีย = null (ฟอร์มให้ผู้ใช้กรอกเอง) */
export async function loadEvDefaults(): Promise<{
  whPerKm: number | null;
  pricePerUnit: number | null;
}> {
  const [whRaw, priceRaw] = await Promise.all([
    getSetting(EV_WH_PER_KM_KEY),
    getSetting(EV_PRICE_PER_UNIT_KEY),
  ]);
  return {
    whPerKm: positiveOrNull(whRaw),
    pricePerUnit: positiveOrNull(priceRaw),
  };
}

export async function saveEvDefaults(
  whPerKm: number,
  pricePerUnit: number
): Promise<void> {
  await setSetting(EV_WH_PER_KM_KEY, String(whPerKm));
  await setSetting(EV_PRICE_PER_UNIT_KEY, String(pricePerUnit));
}

/* ---------- writes ---------- */

/** บันทึก session — validate ก่อนเขียนเสมอ; บันทึกสำเร็จจำค่าล่าสุดไว้เป็น default ครั้งถัดไป */
export async function saveEvSession(
  input: EvInput,
  now: Date = new Date()
): Promise<EvSessionRow> {
  const errors = validateEvInput(input);
  if (errors.km) throw new EvError(errors.km);
  if (errors.whPerKm) throw new EvError(errors.whPerKm);
  if (errors.pricePerUnit) throw new EvError(errors.pricePerUnit);
  if (errors.chargeDate) throw new EvError(errors.chargeDate);

  const { kwh, baht } = evCost(input.km, input.whPerKm, input.pricePerUnit);
  const iso = now.toISOString();
  const row: EvSessionRow = {
    vehicle_id: DEFAULT_VEHICLE_ID,
    charge_date: input.chargeDate,
    km: input.km,
    wh_per_km: input.whPerKm,
    price_per_unit: input.pricePerUnit,
    kwh,
    cost_baht: baht,
    created_at: iso,
    updated_at: iso,
  };
  const id = (await put(EV_SESSIONS_STORE, row)) as number;
  await saveEvDefaults(input.whPerKm, input.pricePerUnit);
  return { ...row, id };
}

/* ---------- reads ---------- */

/** ประวัติทั้งหมด — ใหม่สุดบน: charge_date ใหม่→เก่า แล้ว id ใหม่→เก่า (มติ 7) */
export async function listEvSessions(): Promise<EvSessionRow[]> {
  const rows = await getAllRange<EvSessionRow>(
    EV_SESSIONS_STORE,
    "charge_date",
    fullDateRange()
  );
  return rows.sort(
    (a, b) => b.charge_date.localeCompare(a.charge_date) || b.id! - a.id!
  );
}

function fullDateRange(): IDBKeyRange {
  return IDBKeyRange.bound("0000-01-01", "9999-12-31", false, false);
}

export async function getEvSession(id: number): Promise<EvSessionRow | null> {
  const row = await get<EvSessionRow>(EV_SESSIONS_STORE, id);
  return row ?? null;
}

/** session ของเดือน YYYY-MM ยึด charge_date (AC เพิ่มเติม 3) — ต่อคัน default */
export async function listEvSessionsByMonth(
  month: string,
  vehicleId: string = DEFAULT_VEHICLE_ID
): Promise<EvSessionRow[]> {
  const { start, end } = monthBounds(month);
  const rows = await getAllRange<EvSessionRow>(
    EV_SESSIONS_STORE,
    "vehicle_date",
    IDBKeyRange.bound([vehicleId, start], [vehicleId, end], false, false)
  );
  return rows.sort(
    (a, b) => a.charge_date.localeCompare(b.charge_date) || a.id! - b.id!
  );
}

/* ---------- สรุปรายเดือน (มติ 9) ---------- */

export interface EvMonthlySummary {
  month: string;
  count: number;
  totalKm: number;
  totalKwh: number;
  totalBaht: number;
}

export function evMonthlySummary(
  month: string,
  sessions: EvSessionRow[]
): EvMonthlySummary {
  const totalKm = sessions.reduce((acc, s) => acc + s.km, 0);
  const totalKwh = sessions.reduce((acc, s) => acc + s.kwh, 0);
  const totalBaht = roundBaht(
    sessions.reduce((acc, s) => acc + Math.round(s.cost_baht * 100), 0) / 100
  );
  return {
    month,
    count: sessions.length,
    totalKm: Math.round(totalKm * 100) / 100,
    totalKwh: Math.round(totalKwh * 100) / 100,
    totalBaht,
  };
}

/** จัดกลุ่มตามวันที่เติมไฟ (ใหม่สุดบน) — ใช้ในรายงาน export รายเดือน */
export interface EvDayGroup {
  date: string;
  sessions: EvSessionRow[];
  km: number;
  kwh: number;
  baht: number;
}

export function groupEvSessionsByDate(
  sessions: EvSessionRow[]
): EvDayGroup[] {
  const byDate = new Map<string, EvSessionRow[]>();
  for (const s of sessions) {
    const list = byDate.get(s.charge_date);
    if (list) list.push(s);
    else byDate.set(s.charge_date, [s]);
  }
  return [...byDate.entries()]
    .map(([date, list]) => ({
      date,
      sessions: list,
      km: Math.round(list.reduce((acc, s) => acc + s.km, 0) * 100) / 100,
      kwh: Math.round(list.reduce((acc, s) => acc + s.kwh, 0) * 100) / 100,
      baht:
        Math.round(
          list.reduce((acc, s) => acc + Math.round(s.cost_baht * 100), 0) / 100 * 100
        ) / 100,
    }))
    .sort((a, b) => b.date.localeCompare(a.date));
}

/* ---------- delete (ลบได้ แก้ไม่ได้ — มติ 7; ยืนยันก่อนลบอยู่ที่ UI) ---------- */

export async function deleteEvSession(id: number): Promise<boolean> {
  const existing = await getEvSession(id);
  if (!existing) return false;
  await deleteRow(EV_SESSIONS_STORE, id);
  return true;
}

/** คืน session เดิมหลังเลิกทำการลบ (ATLA-998 กลุ่ม 3 · ADR-0005) — put ด้วย id เดิม ข้อมูลครบทุก field */
export async function restoreEvSession(row: EvSessionRow): Promise<void> {
  if (row.id === undefined) throw new EvError("session ที่จะคืนต้องมี id");
  await put(EV_SESSIONS_STORE, row);
}

/** วันที่เติมไฟ default = วันนี้ Asia/Bangkok (มติ 8) */
export function defaultChargeDate(now: Date = new Date()): string {
  return todayBangkok(now);
}
