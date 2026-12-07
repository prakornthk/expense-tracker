/**
 * สำรอง/ย้ายเครื่องด้วยไฟล์ JSON (จอ "ข้อมูล")
 * - export: ไฟล์เดียวครบทุกตาราง (categories, transactions, keyword_categories)
 * - import: dedupe ด้วย client_id ก่อน แล้ว fallback natural key
 *   (amount, type, date, note, created_at) — import ซ้ำไม่เกิดรายการซ้ำ
 *   หมวด merge ตามชื่อ
 */

import { getAll, put, setSetting } from "@/lib/idb";
import type { CategoryRow, TransactionRow } from "@/lib/idb";
import { roundBaht } from "@/lib/amount";
import { SEED_FLAG } from "@/lib/flags";
import { ensureSeeded } from "@/lib/local-store";

export interface BackupFile {
  version: 2;
  exported_at: string;
  categories: { name: string; created_at: string; updated_at: string }[];
  transactions: {
    amount: number;
    type: "income" | "expense";
    category_name: string | null;
    date: string;
    note: string | null;
    client_id: string | null;
    created_at: string;
    updated_at: string;
  }[];
  keyword_categories: { keyword: string; category_name: string; updated_at: string }[];
}

export async function exportBackup(): Promise<BackupFile> {
  await ensureSeeded();
  const [categories, transactions, keywords] = await Promise.all([
    getAll<CategoryRow>("categories"),
    getAll<TransactionRow>("transactions"),
    getAll<{ keyword: string; category_id: number; updated_at: string }>(
      "keyword_categories"
    ),
  ]);
  const nameById = new Map(categories.map((c) => [c.id!, c.name]));
  return {
    version: 2,
    exported_at: new Date().toISOString(),
    categories: categories.map(({ name, created_at, updated_at }) => ({
      name,
      created_at,
      updated_at,
    })),
    transactions: transactions.map((t) => ({
      amount: t.amount,
      type: t.type,
      category_name: t.category_id !== null ? nameById.get(t.category_id) ?? null : null,
      date: t.date,
      note: t.note,
      client_id: t.client_id,
      created_at: t.created_at,
      updated_at: t.updated_at,
    })),
    keyword_categories: keywords.map((k) => ({
      keyword: k.keyword,
      category_name: nameById.get(k.category_id) ?? "",
      updated_at: k.updated_at,
    })),
  };
}

export interface ImportResult {
  categoriesAdded: number;
  transactionsAdded: number;
  transactionsSkipped: number;
  keywordsAdded: number;
}

/** นำเข้าไฟล์ JSON — ยอดเป็นบาทตามไฟล์; คืนจำนวนแถวที่เพิ่ม/ข้าม */
export async function applyBackup(file: BackupFile): Promise<ImportResult> {
  await ensureSeeded();
  if (!file || file.version !== 2 || !Array.isArray(file.categories)) {
    throw new Error("ไฟล์สำรองไม่ถูกต้อง");
  }
  const now = new Date().toISOString();
  const categories = await getAll<CategoryRow>("categories");
  const nameToId = new Map(categories.map((c) => [c.name, c.id!]));
  let categoriesAdded = 0;
  for (const cat of file.categories) {
    if (!cat?.name || nameToId.has(cat.name)) continue;
    const id = (await put("categories", {
      name: cat.name,
      created_at: cat.created_at || now,
      updated_at: cat.updated_at || now,
    })) as number;
    nameToId.set(cat.name, id);
    categoriesAdded += 1;
  }

  const existingTx = await getAll<TransactionRow>("transactions");
  const seenClientIds = new Set(
    existingTx.map((t) => t.client_id).filter((v): v is string => v !== null)
  );
  const naturalKey = (t: {
    amount: number;
    type: string;
    date: string;
    note: string | null;
    created_at: string;
  }) => `${Math.round(t.amount * 100)}|${t.type}|${t.date}|${t.note ?? ""}|${t.created_at}`;
  const seenNatural = new Set(existingTx.map((t) => naturalKey(t)));

  let transactionsAdded = 0;
  let transactionsSkipped = 0;
  for (const t of file.transactions ?? []) {
    if (
      typeof t?.amount !== "number" ||
      (t.type !== "income" && t.type !== "expense") ||
      typeof t.date !== "string"
    ) {
      transactionsSkipped += 1;
      continue;
    }
    if (t.client_id && seenClientIds.has(t.client_id)) {
      transactionsSkipped += 1;
      continue;
    }
    const key = naturalKey(t);
    if (seenNatural.has(key)) {
      transactionsSkipped += 1;
      continue;
    }
    const nowTs = new Date().toISOString();
    await put("transactions", {
      amount: roundBaht(t.amount),
      type: t.type,
      category_id: t.category_name ? nameToId.get(t.category_name) ?? null : null,
      date: t.date,
      note: t.note ?? null,
      client_id: t.client_id ?? null,
      created_at: t.created_at || nowTs,
      updated_at: t.updated_at || nowTs,
    });
    seenNatural.add(key);
    if (t.client_id) seenClientIds.add(t.client_id);
    transactionsAdded += 1;
  }

  let keywordsAdded = 0;
  const existingKeywords = new Set(
    (
      await getAll<{ keyword: string }>("keyword_categories")
    ).map((k) => k.keyword)
  );
  for (const k of file.keyword_categories ?? []) {
    if (!k?.keyword || !k.category_name || existingKeywords.has(k.keyword)) continue;
    const categoryId = nameToId.get(k.category_name);
    if (categoryId === undefined) continue;
    await put("keyword_categories", {
      keyword: k.keyword,
      category_id: categoryId,
      updated_at: k.updated_at || now,
    });
    existingKeywords.add(k.keyword);
    keywordsAdded += 1;
  }

  await setSetting(SEED_FLAG, "1");
  return { categoriesAdded, transactionsAdded, transactionsSkipped, keywordsAdded };
}

/** เขียนไฟล์ JSON ลงเครื่องผู้ใช้ (จอข้อมูล — ปุ่มส่งออก) */
export function downloadBackupFile(file: BackupFile): void {
  const blob = new Blob([JSON.stringify(file, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `expense-tracker-backup-${file.exported_at.slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
