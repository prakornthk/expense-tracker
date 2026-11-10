import { describe, expect, it } from "vitest";

import {
  enqueueQuickEntry,
  listQueue,
  newClientId,
  removeFromQueue,
  syncQueue,
  type QueueStorage,
} from "@/lib/offline-queue";

function memoryStorage(initial?: string): QueueStorage & { dump(): string | null } {
  const map = new Map<string, string>();
  if (initial !== undefined) map.set("offline-entry-queue-v1", initial);
  return {
    getItem: async (key) => map.get(key) ?? null,
    setItem: async (key, value) => void map.set(key, value),
    dump: () => map.get("offline-entry-queue-v1") ?? null,
  };
}

function jsonResponse(status: number): Response {
  return { ok: status >= 200 && status < 300, status } as Response;
}

describe("offline queue (โครงเดียวกับ lib/offline-queue.ts ของเว็บ)", () => {
  it("enqueue เก็บโครง QueuedQuickEntry ครบ: client_id UUID, date Asia/Bangkok, created_at ISO", async () => {
    const storage = memoryStorage();
    const now = new Date("2026-11-09T18:30:00.000Z"); // 01:30 ของวันที่ 10 ตาม Asia/Bangkok
    const entry = await enqueueQuickEntry("60 กาแฟ", "expense", storage, now);
    expect(entry.kind).toBe("quick");
    expect(entry.text).toBe("60 กาแฟ");
    expect(entry.type).toBe("expense");
    expect(entry.date).toBe("2026-11-10"); // วันที่จดจริงตาม Asia/Bangkok ไม่ใช่ UTC
    expect(entry.created_at).toBe("2026-11-09T18:30:00.000Z");
    expect(entry.client_id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
    );
    expect(await listQueue(storage)).toEqual([entry]);
  });

  it("จดค้านข้ามคืน — sync ส่ง date วันที่จดจริง ไม่ใช่วัน sync (AC6.3)", async () => {
    const storage = memoryStorage();
    const recordedAt = new Date("2026-11-09T19:00:00.000Z"); // 02:00 วันที่ 10 Bangkok
    const entry = await enqueueQuickEntry("40 น้ำ", "expense", storage, recordedAt);
    const bodies: string[] = [];
    const fetchImpl = ((_url: string, init?: RequestInit) => {
      bodies.push(init?.body as string);
      return Promise.resolve(jsonResponse(201));
    }) as typeof fetch;
    const synced = await syncQueue(fetchImpl, storage);
    expect(synced).toBe(1);
    const body = JSON.parse(bodies[0]);
    expect(body.date).toBe(entry.date);
    expect(body.date).toBe("2026-11-10");
    expect(body.created_at).toBe(entry.created_at);
    expect(await listQueue(storage)).toEqual([]);
  });

  it("sync สำเร็จ → ถอดออกจากคิวตามลำดับ และส่ง text ดิบให้ server parse (ไม่ parse เอง)", async () => {
    const storage = memoryStorage();
    const a = await enqueueQuickEntry("60 กาแฟ", "expense", storage);
    const b = await enqueueQuickEntry("500 ขายของ", "income", storage);
    const bodies: string[] = [];
    const fetchImpl = ((_url: string, init?: RequestInit) => {
      bodies.push(init?.body as string);
      return Promise.resolve(jsonResponse(201));
    }) as typeof fetch;
    expect(await syncQueue(fetchImpl, storage)).toBe(2);
    expect(JSON.parse(bodies[0]).client_id).toBe(a.client_id);
    expect(JSON.parse(bodies[1]).client_id).toBe(b.client_id);
    expect(JSON.parse(bodies[0]).text).toBe("60 กาแฟ");
    expect(await listQueue(storage)).toEqual([]);
  });

  it("เน็ตหลุด (fetch throw) → คิวคงเดิม ส่งซ้ำด้วย client_id เดิม (AC6.2 ไม่เกิดรายการซ้ำ)", async () => {
    const storage = memoryStorage();
    const entry = await enqueueQuickEntry("60 กาแฟ", "expense", storage);
    let attempts = 0;
    const bodies: string[] = [];
    const failingFetch = ((_url: string, init?: RequestInit) => {
      attempts += 1;
      bodies.push(init?.body as string);
      return Promise.reject(new TypeError("Network request failed"));
    }) as typeof fetch;
    expect(await syncQueue(failingFetch, storage)).toBe(0);
    expect(await listQueue(storage)).toEqual([entry]);
    // รอบถัดไปออนไลน์ — body ต้องตรงกันทุกไบต์ (client_id เดิม) เพื่อ idempotency ฝั่ง server
    expect(await syncQueue(failingFetch, storage)).toBe(0);
    expect(attempts).toBe(2);
    expect(bodies[1]).toBe(bodies[0]);
    const okFetch = ((_url: string, _init?: RequestInit) =>
      Promise.resolve(jsonResponse(201))) as typeof fetch;
    expect(await syncQueue(okFetch, storage)).toBe(1);
    expect(await listQueue(storage)).toEqual([]);
  });

  it("server ปฏิเสธ (4xx) → หยุด คิวค้างให้เจ้าของเห็น ไม่ลบเงียบๆ", async () => {
    const storage = memoryStorage();
    await enqueueQuickEntry("60 กาแฟ", "expense", storage);
    const fetchImpl = ((_url: string, _init?: RequestInit) =>
      Promise.resolve(jsonResponse(400))) as typeof fetch;
    expect(await syncQueue(fetchImpl, storage)).toBe(0);
    expect((await listQueue(storage)).length).toBe(1);
  });

  it("คิวว่าง → sync ไม่ยิง fetch และไม่ติด in-flight guard", async () => {
    const storage = memoryStorage();
    let calls = 0;
    const fetchImpl = ((_url: string, _init?: RequestInit) => {
      calls += 1;
      return Promise.resolve(jsonResponse(201));
    }) as typeof fetch;
    expect(await syncQueue(fetchImpl, storage)).toBe(0);
    expect(await syncQueue(fetchImpl, storage)).toBe(0);
    expect(calls).toBe(0);
  });

  it("คิวเสียหาย (JSON พัง) → อ่านเป็นคิวว่าง ไม่พังแอป", async () => {
    const storage = memoryStorage("{not-json");
    expect(await listQueue(storage)).toEqual([]);
  });

  it("newClientId ให้ค่าใหม่ไม่ซ้ำทุกครั้ง", () => {
    const seen = new Set([newClientId(), newClientId(), newClientId()]);
    expect(seen.size).toBe(3);
  });

  it("removeFromQueue ถอดเฉพาะตัวที่ระบุ", async () => {
    const storage = memoryStorage();
    await enqueueQuickEntry("60 กาแฟ", "expense", storage);
    const b = await enqueueQuickEntry("40 น้ำ", "expense", storage);
    await removeFromQueue(b.client_id, storage);
    const rest = await listQueue(storage);
    expect(rest.length).toBe(1);
    expect(rest[0].text).toBe("60 กาแฟ");
  });
});
