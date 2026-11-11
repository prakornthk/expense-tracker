import * as SQLite from "expo-sqlite";

import { migrate, type LocalDb } from "@/lib/db";

/**
 * Connection จริงของ expo-sqlite — แยกไฟล์จาก db.ts (pure layer) เพื่อไม่ให้
 * vitest โหลดโมดูล native ตอนทดสอบ SQL — app code เรียก getLocalDb() จากที่นี่
 */

export async function openLocalDb(): Promise<LocalDb> {
  const db = await SQLite.openDatabaseAsync("expensetracker.db");
  await db.execAsync("PRAGMA foreign_keys = ON");
  return {
    execAsync: (sql) => db.execAsync(sql),
    runAsync: (sql, params) =>
      db.runAsync(sql, (params ?? []) as SQLite.SQLiteBindParams),
    getAllAsync: <T>(sql: string, params?: unknown[]) =>
      db.getAllAsync<T>(sql, (params ?? []) as SQLite.SQLiteBindParams),
  };
}

/** เปิดฐานข้อมูล + migrate + seed — เรียกครั้งเดียวต่อ session (singleton) */
let dbPromise: Promise<LocalDb> | null = null;

export function getLocalDb(): Promise<LocalDb> {
  if (!dbPromise) {
    dbPromise = openLocalDb().then(async (db) => {
      await migrate(db);
      return db;
    });
  }
  return dbPromise;
}
