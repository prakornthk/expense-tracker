import { describe, expect, it } from "vitest";
import { clearStore } from "@/lib/idb";
import { applyBackup, exportBackup, type BackupFile } from "@/lib/backup";
import { countRows, ensureSeeded, quickEntry } from "@/lib/local-store";

async function makeBackup(): Promise<BackupFile> {
  await ensureSeeded();
  await quickEntry("60 กาแฟ");
  await quickEntry("1,500 เงินเดือน", "income");
  return exportBackup();
}

describe("export/import JSON (จอข้อมูล)", () => {
  it("export ครบทุกตาราง — ยอดเป็นบาท", async () => {
    const file = await makeBackup();
    expect(file.version).toBe(2);
    expect(file.transactions).toHaveLength(2);
    expect(file.transactions.map((t) => t.amount).sort((a, b) => a - b)).toEqual([60, 1500]);
    expect(file.keyword_categories.length).toBeGreaterThan(0);
    expect(file.categories).toHaveLength(8);
  });

  it("import ซ้ำสองรอบ ไม่เกิดรายการซ้ำ (dedupe client_id + natural key)", async () => {
    const file = await makeBackup();
    // เคลียร์รายการ (จำลองเครื่องใหม่) แล้ว import จากไฟล์ — จำนวนต้องตรงเดิม
    await clearStore("transactions");
    expect((await countRows()).transactions).toBe(0);
    const first = await applyBackup(file);
    expect(first.transactionsAdded).toBe(2);
    expect((await countRows()).transactions).toBe(2);
    // import ซ้ำรอบสอง — ทุกแถวถูกข้าม
    const second = await applyBackup(file);
    expect(second.transactionsAdded).toBe(0);
    expect(second.transactionsSkipped).toBe(2);
    expect((await countRows()).transactions).toBe(2);
  });

  it("ไฟล์ผิดเวอร์ชัน → error", async () => {
    await expect(
      applyBackup({ version: 1 } as unknown as BackupFile)
    ).rejects.toThrow();
  });
});
