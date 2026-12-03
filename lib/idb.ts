/**
 * IndexedDB wrapper — local-first core (มติ 3, 4)
 * โครงตารางตรง db/migrations/ เดิม (categories, transactions, keyword_categories)
 * + settings store (onboarding seen ฯลฯ) — ทุก read/write อยู่ในเบราว์เซอร์
 * ไม่มี server call, ไม่มี login, ไม่มี sync
 */

export const DB_NAME = "expense-tracker";
export const DB_VERSION = 1;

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

export function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB_NAME, DB_VERSION);
    open.onupgradeneeded = () => {
      const db = open.result;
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
    };
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
}

let dbPromise: Promise<IDBDatabase> | null = null;

/** เปิดครั้งเดียวต่อหน้า — reuse connection ทุก store op */
export function getDb(): Promise<IDBDatabase> {
  if (!dbPromise) dbPromise = openDb();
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
