import * as SQLite from "expo-sqlite";
import * as Sharing from "expo-sharing";
import { File, Paths } from "expo-file-system";

import {
  applyBackup,
  buildBackupPayload,
  convertNiiskRows,
  parseBackupPayload,
  type BackupPayload,
  type ImportResult,
  type NiiskRawRows,
} from "@/lib/backup";
import { getLocalDb } from "@/lib/db-native";

/**
 * ฝั่งไฟล์จริงบนเครื่อง (share sheet / file picker / SQLite ไฟล์ .db) — แยกจาก
 * backup.ts ที่เป็น pure logic เพื่อให้ vitest ทดสอบ logic ได้ครบโดยไม่ต้องมีเครื่องจริง
 */

function backupFileName(now: Date): string {
  const stamp = now.toISOString().replace(/[:.]/g, "-").slice(0, 19);
  return `expensetracker-backup-${stamp}.json`;
}

/** export ครบทุกตาราง → ไฟล์เดียวใน cache → share sheet (AC4.1) */
export async function exportBackupAndShare(now: Date = new Date()): Promise<string> {
  const db = await getLocalDb();
  const payload = await buildBackupPayload(db, now.toISOString());
  const file = new File(Paths.cache, backupFileName(now));
  await file.write(JSON.stringify(payload));
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error("อุปกรณ์นี้ไม่รองรับ share sheet");
  }
  await Sharing.shareAsync(file.uri, { mimeType: "application/json" });
  return file.name;
}

async function pickFileText(mimeTypes: string): Promise<string> {
  const picked = await File.pickFileAsync({ mimeTypes });
  if (picked.canceled || picked.result === null) {
    throw new Error("ยกเลิกการเลือกไฟล์");
  }
  return picked.result.text();
}

/** import ไฟล์สำรอง JSON ที่เลือกจากเครื่อง (AC4.2) */
export async function importBackupFromPicker(): Promise<ImportResult> {
  const text = await pickFileText("application/json");
  const payload = parseBackupPayload(text);
  const db = await getLocalDb();
  return applyBackup(db, payload);
}

/**
 * import ประวัติเดิมจาก DB backup ของ NiSK (AC5) — เลือกไฟล์ .db
 * คัดลอกเข้า cache → เปิดด้วย expo-sqlite → อ่าน 3 ตาราง → BackupPayload → applyBackup
 * หน่วยจำนวนเงินเป็นสตางค์ทั้งสองฝั่ง (schema เดียวกับ db/migrations/) จึงคัดลอกค่าตรง
 */
export async function importNiiskBackupFromPicker(): Promise<ImportResult> {
  const picked = await File.pickFileAsync({ mimeTypes: "*/*" });
  if (picked.canceled || picked.result === null) {
    throw new Error("ยกเลิกการเลือกไฟล์");
  }
  const source = picked.result;
  const target = new File(Paths.cache, "nisk-import.db");
  if (target.exists) target.delete();
  await source.copy(target);

  const pickedDb = await SQLite.openDatabaseAsync(
    target.name,
    undefined,
    Paths.cache.uri.replace(/^file:\/\//, "")
  );
  try {
    const payload = await readNiiskPayload(pickedDb);
    const db = await getLocalDb();
    return applyBackup(db, payload);
  } finally {
    await pickedDb.closeAsync();
    if (target.exists) target.delete();
  }
}

const EXPECTED_COLUMNS: Record<string, string[]> = {
  categories: ["id", "name", "created_at", "updated_at"],
  transactions: [
    "id", "amount", "type", "category_id", "date", "note",
    "payment_method", "client_id", "created_at", "updated_at",
  ],
  keyword_categories: ["id", "keyword", "category_id", "updated_at"],
};

/** ตรวจว่าไฟล์ .db มี 3 ตาราง + คอลัมน์ครบตาม schema db/migrations/ — AC5.1 */
async function readNiiskPayload(pickedDb: SQLite.SQLiteDatabase): Promise<BackupPayload> {
  for (const [table, columns] of Object.entries(EXPECTED_COLUMNS)) {
    const info = await pickedDb.getAllAsync<{ name: string }>(`PRAGMA table_info(${table})`);
    if (info.length === 0) {
      throw new Error(`ไฟล์ .db นี้ไม่ใช่ backup ของ Expense Tracker (ไม่พบตาราง ${table})`);
    }
    const have = new Set(info.map((row) => row.name));
    const missing = columns.filter((column) => !have.has(column));
    if (missing.length > 0) {
      throw new Error(`ไฟล์ .db ไม่ตรง schema เดิม: ตาราง ${table} ขาดคอลัมน์ ${missing.join(", ")}`);
    }
  }
  const rows = await pickedDb.getAllAsync<NiiskRawRows["transactions"][number]>(
    `SELECT id, amount, type, category_id, date, note, payment_method, client_id, created_at, updated_at
     FROM transactions ORDER BY id`
  );
  const categories = await pickedDb.getAllAsync<NiiskRawRows["categories"][number]>(
    "SELECT id, name, created_at, updated_at FROM categories ORDER BY id"
  );
  const keywords = await pickedDb.getAllAsync<NiiskRawRows["keyword_categories"][number]>(
    "SELECT id, keyword, category_id, updated_at FROM keyword_categories ORDER BY id"
  );
  return convertNiiskRows(
    { categories, transactions: rows, keyword_categories: keywords },
    new Date().toISOString()
  );
}
