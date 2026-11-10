import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  displayQueuedQuick,
  enqueueEntry,
  listQueue,
  newClientId,
  removeFromQueue,
  syncQueue,
  type QueuedEntry,
  type QueueStorage,
} from "@/lib/offline-queue";

function memoryStorage(): QueueStorage & { dump(): string | null } {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    dump: () => map.get("offline-entry-queue-v1") ?? null,
  };
}

function quickEntry(overrides: Partial<Extract<QueuedEntry, { kind: "quick" }>> = {}) {
  return {
    kind: "quick" as const,
    client_id: newClientId(),
    text: "60 กาแฟ",
    type: "expense" as const,
    date: "2026-11-10",
    created_at: "2026-11-10T10:00:00.000Z",
    ...overrides,
  };
}

function transactionEntry(overrides: Partial<Extract<QueuedEntry, { kind: "transaction" }>> = {}) {
  return {
    kind: "transaction" as const,
    client_id: newClientId(),
    amount: 6000,
    type: "expense" as const,
    category_id: 1,
    date: "2026-11-09",
    note: "ข้าวมันไก่",
    created_at: "2026-11-09T18:30:00.000Z",
    ...overrides,
  };
}

/** fetch mock — ok: response 201, ไม่งั้น throw จำลองเน็ตหลุด */
function mockFetch(behavior: { failAt?: number; status?: number } = {}) {
  const calls: { url: string; body: Record<string, unknown> }[] = [];
  const impl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const index = calls.length;
    calls.push({
      url: String(input),
      body: JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>,
    });
    if (behavior.failAt !== undefined && index >= behavior.failAt) {
      throw new TypeError("Failed to fetch");
    }
    return new Response(JSON.stringify({ id: 1 }), {
      status: behavior.status ?? 201,
    });
  });
  return { impl, calls };
}

let storage: ReturnType<typeof memoryStorage>;

beforeEach(() => {
  storage = memoryStorage();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("คิวจด offline", () => {
  it("enqueue ตามลำดับที่จด และ list อ่านกลับมาครบ", () => {
    const first = quickEntry();
    const second = transactionEntry();
    enqueueEntry(first, storage);
    enqueueEntry(second, storage);
    const queue = listQueue(storage);
    expect(queue).toHaveLength(2);
    expect(queue[0]).toMatchObject({ kind: "quick", client_id: first.client_id });
    expect(queue[1]).toMatchObject({ kind: "transaction", client_id: second.client_id });
  });

  it("removeFromQueue ถอดเฉพาะใบนั้น", () => {
    const first = quickEntry();
    const second = quickEntry();
    enqueueEntry(first, storage);
    enqueueEntry(second, storage);
    removeFromQueue(first.client_id, storage);
    const queue = listQueue(storage);
    expect(queue).toHaveLength(1);
    expect(queue[0].client_id).toBe(second.client_id);
  });

  it("newClientId ไม่ซ้ำกัน", () => {
    const ids = new Set(Array.from({ length: 200 }, () => newClientId()));
    expect(ids.size).toBe(200);
  });

  it("displayQueuedQuick ตีความจดด่วนฝั่ง client ได้ (จำนวนสตางค์ + โน้ต)", () => {
    const display = displayQueuedQuick(quickEntry({ text: "60 กาแฟ" }));
    expect(display.amount).toBe(6000);
    expect(display.note).toBe("กาแฟ");
  });
});

describe("syncQueue (idempotent upload)", () => {
  it("sync ครบทุกรายการ: จดค้าง 5 รายการ → POST ครบ 5 + คิวว่าง", async () => {
    for (let i = 0; i < 5; i++) {
      enqueueEntry(quickEntry({ text: `${i + 1} รายการทดสอบ`, date: `2026-11-0${i + 1}` }), storage);
    }
    const { impl, calls } = mockFetch();
    vi.stubGlobal("fetch", impl);
    const synced = await syncQueue(impl, storage);
    expect(synced).toBe(5);
    expect(listQueue(storage)).toHaveLength(0);
    expect(calls).toHaveLength(5);
    // จดด่วน sync เข้า /api/quick-entry พร้อม client_id + วันที่ตามที่จด
    expect(calls[0].url).toBe("/api/quick-entry");
    expect(calls[0].body.client_id).toBeTruthy();
    expect(calls[0].body.date).toBe("2026-11-01");
    expect(calls[0].body.created_at).toBe("2026-11-10T10:00:00.000Z");
  });

  it("รายการฟอร์มเต็ม sync เข้า /api/transactions พร้อม payload ครบ", async () => {
    const entry = transactionEntry();
    enqueueEntry(entry, storage);
    const { impl, calls } = mockFetch();
    vi.stubGlobal("fetch", impl);
    await syncQueue(impl, storage);
    expect(calls[0].url).toBe("/api/transactions");
    expect(calls[0].body).toMatchObject({
      amount: 6000,
      type: "expense",
      category_id: 1,
      date: "2026-11-09",
      note: "ข้าวมันไก่",
      client_id: entry.client_id,
    });
  });

  it("เน็ตยังหลุด: fetch พังทั้งหมด → คิวคงเดิม", async () => {
    enqueueEntry(quickEntry(), storage);
    const { impl } = mockFetch({ failAt: 0 });
    vi.stubGlobal("fetch", impl);
    const synced = await syncQueue(impl, storage);
    expect(synced).toBe(0);
    expect(listQueue(storage)).toHaveLength(1);
  });

  it("offline ยาวแล้ว sync ได้ครึ่งทางเน็ตหลุด: ตัวที่สำเร็จถอดออก ที่เหลือรอรอบหน้า", async () => {
    for (let i = 0; i < 5; i++) enqueueEntry(quickEntry({ text: `${i + 1} งาน` }), storage);
    const { impl } = mockFetch({ failAt: 3 });
    vi.stubGlobal("fetch", impl);
    const synced = await syncQueue(impl, storage);
    expect(synced).toBe(3);
    const remaining = listQueue(storage);
    expect(remaining).toHaveLength(2);
  });

  it("server ปฏิเสธ (4xx): ไม่ถอดออก — คิวค้างให้เจ้าของเห็น ไม่หายเงียบๆ", async () => {
    enqueueEntry(quickEntry(), storage);
    const { impl } = mockFetch({ status: 400 });
    vi.stubGlobal("fetch", impl);
    const synced = await syncQueue(impl, storage);
    expect(synced).toBe(0);
    expect(listQueue(storage)).toHaveLength(1);
  });

  it("เรียก sync ซ้อนระหว่าง sync กำลังรัน → ใช้ผล run เดียวกัน", async () => {
    enqueueEntry(quickEntry(), storage);
    const { impl } = mockFetch();
    vi.stubGlobal("fetch", impl);
    const [a, b] = await Promise.all([syncQueue(impl, storage), syncQueue(impl, storage)]);
    expect(a).toBe(1);
    expect(b).toBe(1);
    expect(impl).toHaveBeenCalledTimes(1);
  });
});
