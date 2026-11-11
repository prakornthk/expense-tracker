import { DatabaseSync, type SQLInputValue } from "node:sqlite";

import { migrate, SCHEMA_V1, type LocalDb } from "@/lib/db";

/**
 * ตัวต่อ node:sqlite ให้เป็น LocalDb — รัน SQL จริงใน vitest (node)
 * โดยไม่ต้องมี expo-sqlite/เครื่องจริง — SQL ที่ store/backup เขียนเป็น SQLite ล้วน
 * ทำงานเหมือนกันทั้ง expo-sqlite (เครื่องจริง) และ node:sqlite (test)
 */
export function createTestDb(): LocalDb {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  const driver: LocalDb = {
    execAsync: async (sql) => {
      db.exec(sql);
    },
    runAsync: async (sql, params) => {
      const result = db.prepare(sql).run(...((params ?? []) as unknown as SQLInputValue[]));
      return {
        changes: Number(result.changes),
        lastInsertRowId: Number(result.lastInsertRowid),
      };
    },
    getAllAsync: async <T>(sql: string, params?: unknown[]) =>
      db.prepare(sql).all(...((params ?? []) as unknown as SQLInputValue[])) as T[],
  };
  return driver;
}

export async function createMigratedTestDb(): Promise<LocalDb> {
  const db = createTestDb();
  await migrate(db);
  return db;
}

/** schema โดยไม่ seed — จำลอง import ลงฐานข้อมูลเปล่าล้วน */
export async function applySchemaOnly(db: LocalDb): Promise<void> {
  await db.execAsync(SCHEMA_V1);
}
