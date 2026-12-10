import { beforeEach, describe, expect, it } from "vitest";
import { IDBFactory } from "fake-indexeddb";
import { closeDb, DB_NAME, DB_VERSION, EV_SESSIONS_STORE, getAll, getDb, migrationSnapshot } from "@/lib/idb";
import { SEED_FLAG } from "@/lib/flags";
import { countRows } from "@/lib/local-store";
import { evCost, saveEvSession } from "@/lib/ev";
import type { TransactionRow } from "@/lib/idb";

/**
 * AC บังคับ (ATLA-947): เปิด DB เวอร์ชันเดิม → exportBackup() → ปิด → เปิดใหม่เวอร์ชันใหม่
 * ห้าม migrate ใน onupgradeneeded โดยไม่มี snapshot — test เทียบจำนวนรายการเดิมครบ 100%
 */

function shimStorage(): Map<string, string> {
  const store = new Map<string, string>();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  };
  return store;
}

/** จำลอง DB เวอร์ชัน 1 (ก่อน ATLA-947) — schema ตรง v1 ที่ live ใช้อยู่ */
function openV1WithData(
  transactions: Omit<TransactionRow, "id">[]
): Promise<void> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB_NAME, 1);
    open.onupgradeneeded = () => {
      const db = open.result;
      const cat = db.createObjectStore("categories", {
        keyPath: "id",
        autoIncrement: true,
      });
      cat.createIndex("name", "name", { unique: true });
      const tx = db.createObjectStore("transactions", {
        keyPath: "id",
        autoIncrement: true,
      });
      tx.createIndex("date", "date");
      tx.createIndex("client_id", "client_id", { unique: true });
      db.createObjectStore("keyword_categories", { keyPath: "keyword" });
      db.createObjectStore("settings", { keyPath: "key" });
    };
    open.onsuccess = () => {
      const db = open.result;
      const now = new Date().toISOString();
      const tx = db.transaction(
        ["categories", "transactions", "settings", "keyword_categories"],
        "readwrite"
      );
      for (const name of ["อาหาร/เครื่องดื่ม", "เดินทาง", "บิล/ค่าสาธารณูปโภค"]) {
        tx.objectStore("categories").put({ name, created_at: now, updated_at: now });
      }
      for (const row of transactions) tx.objectStore("transactions").put(row);
      tx.objectStore("settings").put({ key: SEED_FLAG, value: "1" });
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => reject(tx.error);
    };
    open.onerror = () => reject(open.error);
  });
}

const SAMPLE_TX = (i: number, date: string, amount: number): Omit<TransactionRow, "id"> => ({
  amount,
  type: "expense",
  category_id: 1,
  date,
  note: `รายการที่ ${i}`,
  client_id: `client-${i}`,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
});

describe("migrate v1 → v2 พร้อม snapshot บังคับ (ATLA-947)", () => {
  beforeEach(() => {
    closeDb();
    globalThis.indexedDB = new IDBFactory();
  });

  it("ข้อมูลเดิมครบ 100% หลัง migrate — snapshot เกิดก่อนเปิดเวอร์ชันใหม่เสมอ", async () => {
    const storage = shimStorage();
    const before = [
      SAMPLE_TX(1, "2026-12-01", 60),
      SAMPLE_TX(2, "2026-12-02", 1500),
      SAMPLE_TX(3, "2026-11-15", 45.5),
      SAMPLE_TX(4, "2026-11-20", 120),
      SAMPLE_TX(5, "2026-11-25", 89),
    ];
    await openV1WithData(before);

    // จุดตรวจ: ก่อนเรียก getDb ยังไม่มี snapshot ใด ๆ
    expect(migrationSnapshot()).toBeNull();

    const db = await getDb();
    expect(db.version).toBe(DB_VERSION);
    expect(db.objectStoreNames.contains(EV_SESSIONS_STORE)).toBe(true);

    // จำนวนรายการเดิมครบ 100% — เทียบ count + เนื้อหาทุกแถว
    const counts = await countRows();
    expect(counts.transactions).toBe(before.length);
    expect(counts.categories).toBe(3);
    const after = await getAll<TransactionRow>("transactions");
    expect(after).toHaveLength(before.length);
    const amountsAfter = after.map((t) => t.amount).sort((a, b) => a - b);
    const amountsBefore = before.map((t) => t.amount).sort((a, b) => a - b);
    expect(amountsAfter).toEqual(amountsBefore);

    // snapshot ถูกบันทึกไว้ก่อน migrate — ตรงข้อมูลที่เคยมี
    const snapshot = migrationSnapshot();
    expect(snapshot).not.toBeNull();
    expect(snapshot!.transactions).toHaveLength(before.length);
    const persisted = JSON.parse(storage.get("migration.snapshot.atla-947")!);
    expect(persisted.transactions).toHaveLength(before.length);
    expect(persisted.categories).toHaveLength(3);

    // เขียนหลัง migrate ได้ทันที — session ไป store ใหม่ ไม่แตะข้อมูลเดิม
    await saveEvSession({ km: 100, whPerKm: 150, pricePerUnit: 5, chargeDate: "2026-12-10" });
    expect((await countRows()).transactions).toBe(before.length);
  });

  it("fresh install — เปิดตรง v2 ไม่ผ่าน snapshot (ไม่มีข้อมูลเดิมให้สำรอง)", async () => {
    shimStorage();
    const db = await getDb();
    expect(db.version).toBe(DB_VERSION);
    expect(db.objectStoreNames.contains(EV_SESSIONS_STORE)).toBe(true);
    expect(migrationSnapshot()).toBeNull();
    await saveEvSession({
      km: 50,
      whPerKm: 140,
      pricePerUnit: 4.2,
      chargeDate: "2026-12-10",
    });
    const { kwh } = evCost(50, 140, 4.2);
    expect(kwh).toBe(7);
  });

  it("เปิดซ้ำหลัง migrate เสร็จ — ไม่ snapshot ซ้ำ", async () => {
    shimStorage();
    await openV1WithData([SAMPLE_TX(1, "2026-12-01", 60)]);
    await getDb();
    expect(migrationSnapshot()).not.toBeNull();

    closeDb();
    await getDb();
    expect(migrationSnapshot()).toBeNull();
    expect((await countRows()).transactions).toBe(1);
  });
});
