/**
 * คิวจด offline ฝั่งแอป (โครงเดียวกับ lib/offline-queue.ts ของเว็บ ATLA-611)
 * - ทุกรายการมี client_id (UUID ฝั่ง client) → server insert แบบ idempotent
 *   (เจอ client_id เดิมคืนแถวเดิม) — sync ส่งซ้ำได้ ไม่มีรายการซ้ำหลัง sync
 * - date = วันที่จดจริง (YYYY-MM-DD Asia/Bangkok), created_at = เวลาที่จดจริง (ISO)
 *   → จดค้านข้ามคืน sync ด้วยวันที่จด ไม่ใช่วัน sync
 * - เจ้าของใช้เครื่องเดียว — คิวเก็บ AsyncStorage อย่างเดียว ไม่มี multi-device merge
 *   ต่างจากเว็บตรง storage เป็น async — API ทั้งหมดคืน Promise (RN ไม่มี localStorage sync)
 */
import { todayBangkok } from "@/lib/datetime";
import { parseQuickEntry } from "@/lib/parser";
import type { TransactionType } from "@/lib/api";

const QUEUE_KEY = "offline-entry-queue-v1";

export interface QueuedQuickEntry {
  kind: "quick";
  client_id: string;
  /** ข้อความบรรทัดเดียวตามที่พิมพ์ — parse ตอน sync (server ทายหมวด + เรียนรู้ให้เหมือนออนไลน์) */
  text: string;
  type: TransactionType;
  /** วันที่ตามที่จดจริง (YYYY-MM-DD Asia/Bangkok) */
  date: string;
  /** เวลาที่จดจริง (ISO) */
  created_at: string;
}

export interface QueueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

/** AsyncStorage ใช้แบบ lazy — ตอน test (node) ไม่ import แพ็กเกจ RN เข้ามา */
function defaultStorage(): QueueStorage {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const AsyncStorage = require("@react-native-async-storage/async-storage");
  return AsyncStorage as unknown as QueueStorage;
}

async function readQueue(storage: QueueStorage): Promise<QueuedQuickEntry[]> {
  try {
    const raw = await storage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as QueuedQuickEntry[]) : [];
  } catch {
    return [];
  }
}

async function writeQueue(storage: QueueStorage, entries: QueuedQuickEntry[]): Promise<void> {
  await storage.setItem(QUEUE_KEY, JSON.stringify(entries));
}

/** client_id ใหม่ทุกครั้ง (ออนไลน์ก็ส่งไปด้วย → sync ซ้ำไม่ซ้ำแถว) — เหมือนเว็บ */
export function newClientId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `tx-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export async function listQueue(
  storage: QueueStorage = defaultStorage()
): Promise<QueuedQuickEntry[]> {
  return readQueue(storage);
}

/** จด offline — เก็บ text ตามที่พิมพ์ + วัน/เวลาที่จดจริง (ไม่ parse เอง ให้ server ทำตอน sync) */
export async function enqueueQuickEntry(
  text: string,
  type: TransactionType,
  storage: QueueStorage = defaultStorage(),
  now: Date = new Date()
): Promise<QueuedQuickEntry> {
  const entry: QueuedQuickEntry = {
    kind: "quick",
    client_id: newClientId(),
    text,
    type,
    date: todayBangkok(now),
    created_at: now.toISOString(),
  };
  await writeQueue(storage, [...(await readQueue(storage)), entry]);
  return entry;
}

export async function removeFromQueue(
  clientId: string,
  storage: QueueStorage = defaultStorage()
): Promise<void> {
  await writeQueue(
    storage,
    (await readQueue(storage)).filter((entry) => entry.client_id !== clientId)
  );
}

/** fetch ที่ค้างห้ามกั้นคิวตลอดไป — ตัดเองเมื่อเกินเวลา (RN ไม่รองรับ AbortSignal.timeout ทุกรุ่น) */
const SYNC_FETCH_TIMEOUT_MS = 10_000;

async function fetchWithTimeout(
  fetchImpl: typeof fetch,
  url: string,
  init: RequestInit
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SYNC_FETCH_TIMEOUT_MS);
  try {
    return await fetchImpl(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

let inFlightSync: Promise<number> | null = null;

/**
 * ส่งคิวทั้งหมดขึ้น server ตามลำดับที่จด — ตัวไหนสำเร็จถึงค่อยถอดออก
 * เน็ตยังหลุด (fetch throw/timeout) → หยุดรอรอบหน้า, server ปฏิเสธ (4xx) → หยุดเหมือนกัน
 * (คิวค้างให้เจ้าของเห็นสถานะ "รอ sync" ได้ ไม่เงียบๆ) — เรียกซ้อนใช้ผล run เดียวกัน
 * รายการที่ fail ยังอยู่ในคิวเดิม client_id เดิม → ส่งซ้ำกี่ครั้ง server ก็ไม่สร้างซ้ำ
 */
export function syncQueue(
  fetchImpl: typeof fetch = fetch,
  storage: QueueStorage = defaultStorage()
): Promise<number> {
  if (inFlightSync) return inFlightSync;
  // holder เลี่ยง TS2454 (อ้าง promise ตัวเองใน finally ก่อน assign จบ) —
  // ตอน finally รัน ค่า assignment เสร็จแล้วเสมอ
  const holder: { promise: Promise<number> | null } = { promise: null };
  const run = (async () => {
    try {
      let synced = 0;
      for (const entry of await readQueue(storage)) {
        try {
          const response = await fetchWithTimeout(fetchImpl, `${apiBaseUrl()}/api/quick-entry`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              text: entry.text,
              type: entry.type,
              client_id: entry.client_id,
              date: entry.date,
              created_at: entry.created_at,
            }),
          });
          if (!response.ok) break;
          await removeFromQueue(entry.client_id, storage);
          synced += 1;
        } catch {
          break;
        }
      }
      return synced;
    } finally {
      // เคลียร์ guard แบบ synchronous ตอนจบ run — ถ้ารอ .then ภายนอก ผู้เรียกคนถัดไป
      // ที่มาติดๆ กันจะได้ promise ตัวเก่าที่จบแล้ว (คืนผล 0 เก่า) แทนที่จะ sync รอบใหม่
      if (inFlightSync && inFlightSync === holder.promise) inFlightSync = null;
    }
  })();
  holder.promise = run;
  inFlightSync = run;
  return run;
}

function apiBaseUrl(): string {
  return process.env.EXPO_PUBLIC_API_BASE_URL ?? "https://money.quantumatr.com";
}

/** แสดงผลจดด่วนที่ยังรอ sync (parse ด้วย keyword ว่าง — หมวดรอ server ทายตอน sync) */
export function displayQueuedQuick(entry: QueuedQuickEntry): {
  amount: number;
  note: string;
} {
  const parsed = parseQuickEntry(entry.text, []);
  return { amount: parsed.amountSatang ?? 0, note: parsed.note };
}
