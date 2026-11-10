/**
 * คิวจด offline (ATLA-611) — เน็ตหลุดจดได้ปกติ เก็บไว้ local แล้ว sync เองเมื่อออนไลน์
 * - ทุกรายการมี client_id (UUID ฝั่ง client) ติดไปด้วย → server insert แบบ idempotent
 *   (เจอ client_id เดิมคืนแถวเดิม) — sync ส่งซ้ำได้ ไม่มีรายการซ้ำหลัง sync
 * - เจ้าของใช้เครื่องเดียว — คิวเก็บ localStorage อย่างเดียว ไม่มี multi-device merge
 */
import { parseQuickEntry } from "@/lib/parser";
import type { TransactionType } from "@/lib/types";

const QUEUE_KEY = "offline-entry-queue-v1";
export const QUEUE_CHANGED_EVENT = "offline-queue-changed";

export interface QueuedQuickEntry {
  kind: "quick";
  client_id: string;
  /** ข้อความบรรทัดเดียวตามที่พิมพ์ — parse ตอน sync (server ทายหมวด + เรียนรู้ให้เหมือนออนไลน์) */
  text: string;
  type: TransactionType;
  /** วันที่ตามที่จดจริง (YYYY-MM-DD Asia/Bangkok) — จดค้านข้ามคืนก็ sync ด้วยวันที่ถูก */
  date: string;
  /** เวลาที่จดจริง (ISO) */
  created_at: string;
}

export interface QueuedTransaction {
  kind: "transaction";
  client_id: string;
  /** หน่วยสตางค์ */
  amount: number;
  type: TransactionType;
  category_id: number | null;
  date: string;
  note: string | null;
  created_at: string;
}

export type QueuedEntry = QueuedQuickEntry | QueuedTransaction;

export interface QueueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** node/test ไม่มี localStorage — ใช้ memory แทนเพื่อไม่ให้ import พัง */
function defaultStorage(): QueueStorage {
  if (typeof localStorage !== "undefined") return localStorage;
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
  };
}

function readQueue(storage: QueueStorage): QueuedEntry[] {
  try {
    const raw = storage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as QueuedEntry[]) : [];
  } catch {
    return [];
  }
}

function writeQueue(storage: QueueStorage, entries: QueuedEntry[]): void {
  storage.setItem(QUEUE_KEY, JSON.stringify(entries));
  notifyChanged();
}

function notifyChanged(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(QUEUE_CHANGED_EVENT));
  }
}

/** client_id ของรายการใหม่ทุกครั้ง (ออนไลน์ก็ส่งไปด้วย → sync ซ้ำไม่ซ้ำแถว) */
export function newClientId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `tx-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function listQueue(storage: QueueStorage = defaultStorage()): QueuedEntry[] {
  return readQueue(storage);
}

export function enqueueEntry(
  entry: QueuedEntry,
  storage: QueueStorage = defaultStorage()
): void {
  writeQueue(storage, [...readQueue(storage), entry]);
}

export function removeFromQueue(
  clientId: string,
  storage: QueueStorage = defaultStorage()
): void {
  writeQueue(
    storage,
    readQueue(storage).filter((entry) => entry.client_id !== clientId)
  );
}

let inFlightSync: Promise<number> | null = null;

/**
 * ส่งคิวทั้งหมดขึ้น server ตามลำดับที่จด — ตัวไหน sync สำเร็จถึงค่อยถอดออก
 * เน็ตยังหลุด (fetch throw) → หยุดแล้วรอรอบหน้า, server ปฏิเสธ (4xx) → หยุดเหมือนกัน
 * (คิวค้างให้เจ้าของเห็นสถานะ "รอ sync" และลบเองได้ ไม่เงียบๆ) — เรียกซ้อนใช้ผล run เดียวกัน
 */
export function syncQueue(
  fetchImpl: typeof fetch = fetch,
  storage: QueueStorage = defaultStorage()
): Promise<number> {
  if (inFlightSync) return inFlightSync;
  inFlightSync = (async () => {
    let synced = 0;
    for (const entry of readQueue(storage)) {
      const body =
        entry.kind === "quick"
          ? {
              text: entry.text,
              type: entry.type,
              client_id: entry.client_id,
              date: entry.date,
              created_at: entry.created_at,
            }
          : {
              amount: entry.amount,
              type: entry.type,
              category_id: entry.category_id,
              date: entry.date,
              note: entry.note,
              client_id: entry.client_id,
              created_at: entry.created_at,
            };
      try {
        const response = await fetchImpl(
          entry.kind === "quick" ? "/api/quick-entry" : "/api/transactions",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          }
        );
        if (!response.ok) break;
        removeFromQueue(entry.client_id, storage);
        synced += 1;
      } catch {
        break;
      }
    }
    inFlightSync = null;
    return synced;
  })();
  return inFlightSync;
}

/** แสดงผลจดด่วนที่ยังรอ sync ฝั่ง client (parse ด้วย keyword ว่าง — หมวดรอ server ทายตอน sync) */
export function displayQueuedQuick(entry: QueuedQuickEntry): {
  amount: number;
  note: string;
} {
  const parsed = parseQuickEntry(entry.text, []);
  return { amount: parsed.amountSatang ?? 0, note: parsed.note };
}
