/**
 * SQLite บนเครื่อง — store หลักของแอป (local-first, ADR-0002)
 *
 * ไฟล์นี้เป็น pure layer (schema + migrate + seed) ไม่ import โมดูล native ตรงๆ
 * เพื่อให้ vitest รัน SQL จริงบน node:sqlite ได้ — connection จริง (expo-sqlite)
 * อยู่ใน db-native.ts
 *
 * โครงตารางอ้าง schema server เดิม (db/migrations/001_init.sql + 002_client_id.sql)
 * ให้ import ประวัติจาก NiSK ได้ตรงโดยไม่ต้องแปลงค่า — และวางโครงรองรับ
 * analytics/กราฟเฟสถัดไป (มติ 9): date TEXT YYYY-MM-DD มี index, category_id มี index,
 * payment_method เก็บคอลัมน์ไว้แล้วเหมือนเดิม (ยังไม่ใช้)
 */

export interface SqlRunResult {
  changes: number;
  lastInsertRowId: number;
}

export interface LocalDb {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params?: unknown[]): Promise<SqlRunResult>;
  getAllAsync<T = unknown>(sql: string, params?: unknown[]): Promise<T[]>;
}

/**
 * หมวดเริ่มต้น + keyword เริ่มต้น — ชุดเดียวกับ db/seed.ts ของ server (AC8.3: ห้ามแก้ไฟล์
 * นอก mobile/ จึงคัดลอกมาไว้ที่นี่) — เรียนคำเริ่มต้น updated_at = เวลาติดตั้ง
 * (recency เท่ากันหมด → parser ใช้ longest-match tie-break ก่อน ตามกติกาเดิม)
 */
const DEFAULT_CATEGORIES = [
  "อาหาร/เครื่องดื่ม",
  "เดินทาง",
  "บิล/ค่าสาธารณูปโภค",
  "ช้อปปิ้ง",
  "สุขภาพ",
  "บันเทิง",
  "ลงทุน",
  "อื่นๆ",
] as const;

const DEFAULT_KEYWORDS: Readonly<Record<string, readonly string[]>> = {
  "อาหาร/เครื่องดื่ม": [
    "กาแฟ", "ชา", "ข้าว", "อาหาร", "ขนม", "น้ำ", "เครื่องดื่ม", "คาเฟ่",
    "มื้อ", "กิน", "ชาบู", "หมูกรอบ",
  ],
  "เดินทาง": [
    "ค่ารถ", "รถเมล์", "แท็กซี่", "มอเตอร์ไซค์", "รถไฟฟ้า", "bts", "mrt",
    "น้ำมัน", "จอดรถ", "grab", "โดยสาร", "ต่างจังหวัด",
  ],
  "บิล/ค่าสาธารณูปโภค": [
    "ค่าไฟ", "ค่าน้ำ", "ค่าเน็ต", "ค่าโทร", "ค่าโทรศัพท์", "ค่าอินเทอร์เน็ต",
    "บิล", "ค่าใช้จ่ายบ้าน",
  ],
  "ช้อปปิ้ง": [
    "ช้อป", "ซื้อของ", "เสื้อ", "กางเกง", "รองเท้า", "shopee", "lazada",
    "ของใช้",
  ],
  "สุขภาพ": [
    "หมอ", "ยา", "โรงพยาบาล", "คลินิก", "ทันตกรรม", "ฟัน", "ออกกำลังกาย",
    "gym", "วัคซีน",
  ],
  "บันเทิง": [
    "หนัง", "เกม", "เที่ยว", "คาราโอเกะ", "netflix", "spotify", "youtube",
    "streaming",
  ],
  "ลงทุน": [
    "ลงทุน", "หุ้น", "ทอง", "กองทุน", "crypto", "bitcoin", "ดอกเบี้ย",
    "ประกัน",
  ],
} as const;

export const SCHEMA_V1 = `
CREATE TABLE IF NOT EXISTS categories (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT    NOT NULL UNIQUE,
  created_at TEXT    NOT NULL,
  updated_at TEXT    NOT NULL
);

CREATE TABLE IF NOT EXISTS transactions (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  amount         INTEGER NOT NULL,
  type           TEXT    NOT NULL CHECK (type IN ('income', 'expense')),
  category_id    INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  date           TEXT    NOT NULL,
  note           TEXT,
  payment_method TEXT,
  client_id      TEXT,
  created_at     TEXT    NOT NULL,
  updated_at     TEXT    NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(date);
CREATE INDEX IF NOT EXISTS idx_transactions_category ON transactions(category_id);
-- analytics เฟสถัดไป (มติ 9 — ยังไม่ implement กราฟ): กราฟยอดรายเดือน/แยกประเภทกรองด้วย (type, date)
CREATE INDEX IF NOT EXISTS idx_transactions_type_date ON transactions(type, date);

CREATE TABLE IF NOT EXISTS keyword_categories (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  keyword     TEXT    NOT NULL UNIQUE,
  category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  updated_at  TEXT    NOT NULL
);

-- idempotent สำหรับ import ประวัติ/ย้ายเครื่อง (ทายาทของ 002_client_id.sql ฝั่ง server)
CREATE UNIQUE INDEX IF NOT EXISTS idx_transactions_client_id ON transactions(client_id);
`;

export const SCHEMA_VERSION = 1;

export async function migrate(db: LocalDb): Promise<void> {
  const row = await db.getAllAsync<{ user_version: number }>("PRAGMA user_version");
  const version = row[0]?.user_version ?? 0;
  if (version >= SCHEMA_VERSION) return;
  await db.execAsync(SCHEMA_V1);
  await seedDefaults(db);
  await db.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION}`);
}

async function seedDefaults(db: LocalDb): Promise<void> {
  const seeded = await db.getAllAsync<{ n: number }>("SELECT COUNT(*) AS n FROM categories");
  if ((seeded[0]?.n ?? 0) > 0) return;
  const now = new Date().toISOString();
  for (const name of DEFAULT_CATEGORIES) {
    await db.runAsync(
      "INSERT OR IGNORE INTO categories (name, created_at, updated_at) VALUES (?, ?, ?)",
      [name, now, now]
    );
  }
  const rows = await db.getAllAsync<{ id: number; name: string }>(
    "SELECT id, name FROM categories"
  );
  const idByName = new Map(rows.map((r) => [r.name, r.id]));
  for (const [categoryName, keywords] of Object.entries(DEFAULT_KEYWORDS)) {
    const categoryId = idByName.get(categoryName);
    if (categoryId === undefined) continue;
    for (const keyword of keywords) {
      await db.runAsync(
        "INSERT OR IGNORE INTO keyword_categories (keyword, category_id, updated_at) VALUES (?, ?, ?)",
        [keyword, categoryId, now]
      );
    }
  }
}
