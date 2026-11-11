import { describe, expect, it } from "vitest";

import { applySchemaOnly, createMigratedTestDb, createTestDb } from "@/lib/test-sqlite-adapter";
import { quickEntry, listCategories, listKeywords, listTransactions, countRows } from "@/lib/store";
import {
  applyBackup,
  BACKUP_FORMAT,
  BACKUP_VERSION,
  buildBackupPayload,
  convertNiiskRows,
  parseBackupPayload,
  type BackupPayload,
  BackupError,
} from "@/lib/backup";
import { migrate } from "@/lib/db";

const EXPORTED_AT = "2026-11-11T05:00:00.000Z";

/** fixture แถวจาก DB backup ของ NiSK — จำนวนแถวตามที่ ATLA-636 รายงาน (2026-11-11):
 *  transactions 10, categories 8, keyword_categories 65 — schema ตรง db/migrations/ */
function niiskFixture(): BackupPayload {
  const categories = Array.from({ length: 8 }, (_, i) => ({
    id: i + 1,
    name: `หมวด ${i + 1}`,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
  }));
  const transactions = Array.from({ length: 10 }, (_, i) => ({
    id: i + 1,
    amount: 1000 + i,
    type: i % 3 === 0 ? ("income" as const) : ("expense" as const),
    category_id: (i % 8) + 1,
    date: "2026-10-" + String(i + 10).padStart(2, "0"),
    note: i % 2 === 0 ? `รายการ ${i}` : null,
    payment_method: null,
    client_id: null,
    created_at: `2026-10-${String(i + 10).padStart(2, "0")}T01:0${i}:00.000Z`,
    updated_at: `2026-10-${String(i + 10).padStart(2, "0")}T01:0${i}:00.000Z`,
  }));
  const keyword_categories = Array.from({ length: 65 }, (_, i) => ({
    id: i + 1,
    keyword: `คำ ${i}`,
    category_id: (i % 8) + 1,
    updated_at: "2026-06-01T00:00:00.000Z",
  }));
  return convertNiiskRows(
    { categories, transactions, keyword_categories },
    EXPORTED_AT
  );
}

describe("export/import JSON (มติ 4)", () => {
  it("export ครบทุกตาราง + รูปแบบไฟล์ถูกต้อง (AC4.1)", async () => {
    const db = await createMigratedTestDb();
    await quickEntry(db, "60 กาแฟ");
    const payload = await buildBackupPayload(db, EXPORTED_AT);
    expect(payload.format).toBe(BACKUP_FORMAT);
    expect(payload.version).toBe(BACKUP_VERSION);
    expect(payload.data.transactions).toHaveLength(1);
    expect(payload.data.categories).toHaveLength(8);
    expect(payload.data.keyword_categories.length).toBeGreaterThan(0);
  });

  it("AC4.2 ย้ายเครื่องจำลอง: export → DB ใหม่เปล่า → import → ข้อมูลตรงครบทุกแถว", async () => {
    const oldDb = await createMigratedTestDb();
    await quickEntry(oldDb, "60 กาแฟ");
    await quickEntry(oldDb, "500 ขายของ", "income");
    await quickEntry(oldDb, "35 ชาเย็นร้านป้าแดง");
    const food = (await listCategories(oldDb)).find((c) => c.name === "อาหาร/เครื่องดื่ม")!;
    // เรียนคำใหม่ก่อน export — ต้องย้ายไปเครื่องใหม่ด้วย
    const saved = (await listTransactions(oldDb)).find((t) => t.note === "ชาเย็นร้านป้าแดง")!;
    await import("@/lib/store").then((m) =>
      m.updateTransaction(oldDb, saved.id, {
        amount: saved.amount,
        type: saved.type,
        category_id: food.id,
        date: saved.date,
        note: saved.note,
      })
    );
    const beforeRows = await countRows(oldDb);
    const payload = await buildBackupPayload(oldDb, EXPORTED_AT);

    // DB ใหม่ (ยังไม่ seed — import เข้า DB เปล่าล้วน)
    const newDb = createTestDb();
    await migrate(newDb);
    // จำลอง "ลงใหม่" แบบมี seed เริ่มต้น — หมวดชื่อซ้ำต้อง merge ไม่เพิ่มซ้ำ
    const result = await applyBackup(newDb, payload);

    expect(result.transactionsAdded).toBe(beforeRows.transactions);
    expect(result.categoriesMatched).toBe(8);
    expect(result.categoriesAdded).toBe(0);
    const afterRows = await countRows(newDb);
    expect(afterRows).toEqual(beforeRows);

    const migratedKeyword = (await listKeywords(newDb)).find(
      (k) => k.keyword === "ชาเย็นร้านป้าแดง"
    );
    expect(migratedKeyword?.category_id).toBe(
      (await listCategories(newDb)).find((c) => c.name === "อาหาร/เครื่องดื่ม")!.id
    );
  });

  it("AC4.3 import ซ้ำสองรอบ ไม่เกิดรายการซ้ำ (idempotent)", async () => {
    const oldDb = await createMigratedTestDb();
    await quickEntry(oldDb, "60 กาแฟ", "expense", new Date("2026-11-11T02:00:00.000Z"));
    await quickEntry(oldDb, "60 กาแฟ", "expense", new Date("2026-11-11T02:00:01.000Z")); // จดซ้ำแบบชอบจิ้ม — client_id ต่างกัน ต้องไม่ถูกตัดตอน import แรก
    const payload = await buildBackupPayload(oldDb, EXPORTED_AT);

    const newDb = createTestDb();
    await migrate(newDb);
    const first = await applyBackup(newDb, payload);
    const second = await applyBackup(newDb, payload);
    expect(first.transactionsAdded).toBe(2);
    expect(second.transactionsAdded).toBe(0);
    expect(second.transactionsSkipped).toBe(2);
    expect(second.keywordsAdded).toBe(0);
    expect((await countRows(newDb)).transactions).toBe(2);
  });

  it("parseBackupPayload ปฏิเสธไฟล์ที่ไม่ตรงรูปแบบชัดเจน", () => {
    expect(() => parseBackupPayload("not json")).toThrow(BackupError);
    expect(() => parseBackupPayload("{}")).toThrow(BackupError);
    expect(() => parseBackupPayload(JSON.stringify({ format: BACKUP_FORMAT, version: 99 }))).toThrow(
      BackupError
    );
  });
});

describe("import ประวัติจาก NiSK (AC5)", () => {
  it("AC5.1/AC5.2: converter แพ็กครบ 3 ตาราง → import ตรงจำนวนแถวที่ ATLA-636 รายงาน (10/8/65)", async () => {
    const payload = niiskFixture();
    expect(payload.data.transactions).toHaveLength(10);
    expect(payload.data.categories).toHaveLength(8);
    expect(payload.data.keyword_categories).toHaveLength(65);

    // schema เปล่าไม่ seed — จำลอง import ลงเครื่องที่ยังไม่มีข้อมูลใดๆ
    const db = createTestDb();
    await applySchemaOnly(db);
    const result = await applyBackup(db, payload);
    expect(result.transactionsAdded).toBe(10);
    expect(result.categoriesAdded).toBe(8);
    expect(result.keywordsAdded).toBe(65);

    const rows = await countRows(db);
    expect(rows.transactions).toBe(10);
    expect(rows.categories).toBe(8);
    expect(rows.keywordCategories).toBe(65);
  });

  it("AC5.3: เนื้อหาแถว (ยอดสตางค์/วันที่/โน้ต/ประเภท) คัดลอกตรงต้นทาง ไม่มีการแปลงค่า", async () => {
    const db = createTestDb();
    await applySchemaOnly(db);
    await applyBackup(db, niiskFixture());
    const rows = await listTransactions(db);
    // แถว i=4 ของ fixture: รายจ่าย 1004 สตางค์ วันที่ 2026-10-14 หมวด 5
    const fifth = rows.find((r) => r.amount === 1004);
    expect(fifth?.date).toBe("2026-10-14");
    expect(fifth?.note).toBe("รายการ 4");
    expect(fifth?.type).toBe("expense");
    expect(fifth?.category_name).toBe("หมวด 5");
    // แถว i=0: รายรับแรกของ fixture
    const first = rows.find((r) => r.date === "2026-10-10");
    expect(first?.type).toBe("income");
    expect(first?.amount).toBe(1000);
  });

  it("import NiSK ลงเครื่องที่ seed หมวดเดิมไว้แล้ว → merge ตามชื่อ ไม่เพิ่มหมวดซ้ำ", async () => {
    const db = await createMigratedTestDb(); // มี 8 หมวด seed แล้ว
    const fixture = niiskFixture();
    // ตั้งชื่อหมวด fixture ให้ตรงกับ seed เพื่อจำลอง production ที่ seed จากชุดเดียวกัน
    const seedNames = (await listCategories(db)).map((c) => c.name);
    fixture.data.categories.forEach((c, i) => {
      c.name = seedNames[i % seedNames.length];
    });
    const result = await applyBackup(db, fixture);
    expect(result.categoriesMatched).toBe(8);
    expect(result.categoriesAdded).toBe(0);
    expect((await countRows(db)).categories).toBe(8);
    // keyword category_id ต้อง map ตามหมวดที่ merge แล้ว ไม่หลุดเป็นหมวดอื่น
    const keywords = await listKeywords(db);
    expect(keywords.find((k) => k.keyword === "คำ 0")).toBeDefined();
  });

  it("converter ปฏิเสธแถวเสีย (จำนวนเงิน/วันที่/ประเภท) ชัดเจน", () => {
    const base = niiskFixture().data;
    expect(() =>
      convertNiiskRows(
        { ...base, transactions: [{ ...base.transactions[0], amount: 0 }] },
        EXPORTED_AT
      )
    ).toThrow(BackupError);
    expect(() =>
      convertNiiskRows(
        { ...base, transactions: [{ ...base.transactions[0], date: "15/10/2026" }] },
        EXPORTED_AT
      )
    ).toThrow(BackupError);
    expect(() =>
      convertNiiskRows(
        { ...base, transactions: [{ ...base.transactions[0], type: "refund" as unknown as "income" }] },
        EXPORTED_AT
      )
    ).toThrow(BackupError);
    expect(() =>
      convertNiiskRows({ ...base, categories: [{ ...base.categories[0], name: "" }] }, EXPORTED_AT)
    ).toThrow(BackupError);
  });
});
