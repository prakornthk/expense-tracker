/**
 * IndexedDB wrapper — local-first core (มติ 3, 4)
 * โครงตารางตรง db/migrations/ เดิม (categories, transactions, keyword_categories)
 * + settings store (onboarding seen ฯลฯ) — ทุก read/write อยู่ในเบราว์เซอร์
 * ไม่มี server call, ไม่มี login, ไม่มี sync
 */

export const DB_NAME = "expense-tracker";
export const DB_VERSION = 2;

export interface CategoryRow {
  id?: number;
  name: string;
  created_at: string;
  updated_at: string;
}

export interface TransactionRow {
  id?: number;
  /** หน่วยบาท (ตัวเลขปกติ) — สตางค์เกิดเฉพาะตอน import จาก backup (÷100 ที่ converter) */
  amount: number;
  type: "income" | "expense";
  category_id: number | null;
  date: string;
  note: string | null;
  client_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface KeywordRow {
  keyword: string;
  category_id: number;
  updated_at: string;
}

/** store ประวัติเติมไฟ EV (ATLA-947) — แยกสมบูรณ์จากสมุดรายจ่าย (มติ 3) */
export const EV_SESSIONS_STORE = "ev_sessions";

export interface EvSessionRow {
  id?: number;
  /** รถ (โครงรองรับหลายคัน — v1 คันเดียวตามมติ 1 แต่ห้าม hardcode จน migrate ใหม่) */
  vehicle_id: string;
  /** วันที่เติมไฟ YYYY-MM-DD (Asia/Bangkok) — สรุปเดือนยึดค่านี้ ไม่ใช่วันที่กดบันทึก (มติ 8, AC เพิ่มเติม 3) */
  charge_date: string;
  km: number;
  wh_per_km: number;
  price_per_unit: number;
  kwh: number;
  cost_baht: number;
  created_at: string;
  updated_at: string;
}

function reqToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
    tx.onerror = () => reject(tx.error);
  });
}

/** สร้าง store ทุกเวอร์ชันแบบ idempotent — เรียกจาก onupgradeneeded ทุกทาง (v1 ใหม่ / v1→v2) */
function upgradeDb(db: IDBDatabase): void {
  if (!db.objectStoreNames.contains("categories")) {
    const store = db.createObjectStore("categories", {
      keyPath: "id",
      autoIncrement: true,
    });
    store.createIndex("name", "name", { unique: true });
  }
  if (!db.objectStoreNames.contains("transactions")) {
    const store = db.createObjectStore("transactions", {
      keyPath: "id",
      autoIncrement: true,
    });
    store.createIndex("date", "date");
    store.createIndex("client_id", "client_id", { unique: true });
  }
  if (!db.objectStoreNames.contains("keyword_categories")) {
    db.createObjectStore("keyword_categories", { keyPath: "keyword" });
  }
  if (!db.objectStoreNames.contains("settings")) {
    db.createObjectStore("settings", { keyPath: "key" });
  }
  if (!db.objectStoreNames.contains(EV_SESSIONS_STORE)) {
    const store = db.createObjectStore(EV_SESSIONS_STORE, {
      keyPath: "id",
      autoIncrement: true,
    });
    store.createIndex("charge_date", "charge_date");
    // compound [vehicle_id, charge_date] — query ต่อคันได้เมื่อเพิ่มคันภายหลัง (AC เพิ่มเติม 1)
    store.createIndex("vehicle_date", ["vehicle_id", "charge_date"]);
  }
}

function openDbAt(version: number): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB_NAME, version);
    open.onupgradeneeded = () => upgradeDb(open.result);
    open.onblocked = () =>
      reject(new Error("มีแท็บอื่นเปิดฐานข้อมูลเวอร์ชันเก่า — ปิดแล้วรีเฟรช"));
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
}

export function openDb(): Promise<IDBDatabase> {
  return openDbAt(DB_VERSION);
}

/* ---------- migrate พร้อม snapshot บังคับ (ATLA-947) ----------
 * AC: เปิด DB เวอร์ชันเดิม → exportBackup() → ปิด → เปิดใหม่เวอร์ชันใหม่
 * ห้าม migrate ใน onupgradeneeded โดยไม่มี snapshot — เพราะ IDB upgrade
 * ไม่มี transaction ครอบข้าม connection ทำให้ crash กลางทางสร้างข้อมูลเสียหายไม่ได้
 */

const MIGRATION_SNAPSHOT_KEY = "migration.snapshot.atla-947";
let lastSnapshot: import("@/lib/backup").BackupFile | null = null;

/** snapshot ล่าสุดที่ใช้ migrate (diagnostics/test) — null ถ้าไม่มีการ migrate ครั้งนี้ */
export function migrationSnapshot():
  | import("@/lib/backup").BackupFile
  | null {
  return lastSnapshot;
}

function persistSnapshot(file: import("@/lib/backup").BackupFile): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(MIGRATION_SNAPSHOT_KEY, JSON.stringify(file));
    }
  } catch {
    // storage เต็ม/โหมดส่วนตัว — snapshot ยังถือว่าเกิดแล้วในหน่วยความจำก่อนเปิดเวอร์ชันใหม่
  }
}

/** เปิดไม่ระบุเวอร์ชัน — ไม่ trigger upgrade ของเรา; created = DB ถูกสร้างใหม่ให้เพิ่ง */
function peekDb(): Promise<{ version: number; created: boolean }> {
  return new Promise((resolve, reject) => {
    let created = false;
    const open = indexedDB.open(DB_NAME);
    open.onupgradeneeded = () => {
      // DB ยังไม่มีอยู่ (fresh install) — สร้าง store v1 ให้ครบ ไม่งั้น exportBackup อ่านไม่ได้
      created = true;
      upgradeDb(open.result);
    };
    open.onsuccess = () => {
      const version = open.result.version;
      open.result.close();
      resolve({ version, created });
    };
    open.onerror = () => reject(open.error);
  });
}

/** เปิด DB แบบผ่าน sequence snapshot ก่อน migrate เสมอ (จุดเดียวที่ getDb ใช้) */
export async function openDbMigrated(): Promise<IDBDatabase> {
  // snapshot สะท้อนเฉพาะ migrate ของการเปิดครั้งนี้ — เปิดใหม่โดยไม่ migrate ต้องอ่านได้ null
  lastSnapshot = null;
  const { version: current, created } = await peekDb();
  if (created || current >= DB_VERSION) return openDbAt(DB_VERSION);

  // upgrade path — snapshot ก่อนเสมอ: เปิดเวอร์ชันเดิม → exportBackup → ปิด → เปิดเวอร์ชันใหม่
  const oldDb = await openDbAt(current);
  // ระหว่าง snapshot: getDb() ต้องชี้ DB เวอร์ชันเดิม (exportBackup ใช้ getAll ผ่าน dbPromise)
  // จบแล้วคืน in-flight promise เดิม — ตั้ง null จะทำให้ getDb ถัดไปเปิด connection ซ้ำ (race + leak)
  const pending = dbPromise;
  dbPromise = Promise.resolve(oldDb);
  let snapshot: import("@/lib/backup").BackupFile;
  try {
    // dynamic import กันวงจร idb → backup → idb
    const { exportBackup } = await import("@/lib/backup");
    snapshot = await exportBackup();
  } finally {
    oldDb.close();
    dbPromise = pending;
  }
  lastSnapshot = snapshot;
  persistSnapshot(snapshot);
  return openDbAt(DB_VERSION);
}

let dbPromise: Promise<IDBDatabase> | null = null;

/** เปิดครั้งเดียวต่อหน้า — reuse connection ทุก store op */
export function getDb(): Promise<IDBDatabase> {
  if (!dbPromise) dbPromise = openDbMigrated();
  return dbPromise;
}

/** ปิด connection ที่ cache ไว้ (ใช้ตอน test reset DB factory) */
export function closeDb(): void {
  if (!dbPromise) return;
  void dbPromise.then((db) => db.close()).catch(() => undefined);
  dbPromise = null;
}

export async function getAll<T>(
  storeName: string,
  index?: { name: string; direction?: IDBCursorDirection | null }
): Promise<T[]> {
  const db = await getDb();
  const tx = db.transaction(storeName, "readonly");
  const store = tx.objectStore(storeName);
  const source = index ? store.index(index.name) : store;
  return reqToPromise(source.getAll() as IDBRequest<T[]>);
}

/** อ่านเฉพาะช่วงบน index — IDBKeyRange (เช่นหน้าต่างเดือนบน index `date`) ไม่โหลดทั้งตาราง */
export async function getAllRange<T>(
  storeName: string,
  indexName: string,
  range: IDBKeyRange
): Promise<T[]> {
  const db = await getDb();
  const tx = db.transaction(storeName, "readonly");
  const source = tx.objectStore(storeName).index(indexName);
  return reqToPromise(source.getAll(range) as IDBRequest<T[]>);
}

export async function get<T>(
  storeName: string,
  key: IDBValidKey
): Promise<T | undefined> {
  const db = await getDb();
  const tx = db.transaction(storeName, "readonly");
  return reqToPromise(tx.objectStore(storeName).get(key) as IDBRequest<T>);
}

export async function count(storeName: string): Promise<number> {
  const db = await getDb();
  const tx = db.transaction(storeName, "readonly");
  return reqToPromise(tx.objectStore(storeName).count());
}

/** เขียนหลายอย่างใน transaction เดียว — atomic ทั้งชุด */
export async function withStores<T>(
  storeNames: string[],
  mode: IDBTransactionMode,
  fn: (stores: Record<string, IDBObjectStore>) => Promise<T>
): Promise<T> {
  const db = await getDb();
  const tx = db.transaction(storeNames, mode);
  const stores: Record<string, IDBObjectStore> = {};
  for (const name of storeNames) stores[name] = tx.objectStore(name);
  const result = await fn(stores);
  await txDone(tx);
  return result;
}

export async function put(
  storeName: string,
  value: unknown
): Promise<IDBValidKey> {
  return withStores([storeName], "readwrite", async (stores) =>
    reqToPromise(stores[storeName].put(value))
  );
}

export async function deleteRow(
  storeName: string,
  key: IDBValidKey
): Promise<void> {
  return withStores([storeName], "readwrite", async (stores) =>
    reqToPromise(stores[storeName].delete(key))
  );
}

export async function clearStore(storeName: string): Promise<void> {
  return withStores([storeName], "readwrite", async (stores) =>
    reqToPromise(stores[storeName].clear())
  );
}

/* ---------- settings ---------- */

export async function getSetting(key: string): Promise<string | null> {
  const row = await get<{ key: string; value: string }>("settings", key);
  return row?.value ?? null;
}

export async function setSetting(key: string, value: string): Promise<void> {
  await put("settings", { key, value });
}
