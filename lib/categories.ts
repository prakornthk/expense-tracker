import { getDb } from "@/lib/db";
import type { Category, CategoryWithUsage } from "@/lib/types";

/** ตรวจ body ของ POST/PATCH หมวด — ใช้ร่วมกันทั้งสอง route (กัน validate ซ้ำ) */
export function parseCategoryName(
  body: { name?: unknown }
): { ok: true; name: string } | { ok: false; error: string; status: 400 } {
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name) return { ok: false, error: "กรุณาตั้งชื่อหมวด", status: 400 };
  if (name.length > 100) {
    return { ok: false, error: "ชื่อหมวดยาวเกินไป (สูงสุด 100 ตัวอักษร)", status: 400 };
  }
  return { ok: true, name };
}

export function listCategories(): CategoryWithUsage[] {
  const db = getDb();
  return db
    .prepare(
      `SELECT c.id, c.name, c.created_at, c.updated_at,
              (SELECT COUNT(*) FROM transactions t WHERE t.category_id = c.id) AS transaction_count
       FROM categories c ORDER BY c.id`
    )
    .all() as CategoryWithUsage[];
}

export function getCategory(id: number): Category | undefined {
  return getDb()
    .prepare("SELECT id, name, created_at, updated_at FROM categories WHERE id = ?")
    .get(id) as Category | undefined;
}

export function createCategory(name: string): Category {
  const db = getDb();
  const now = new Date().toISOString();
  const result = db
    .prepare(
      "INSERT INTO categories (name, created_at, updated_at) VALUES (?, ?, ?)"
    )
    .run(name.trim(), now, now);
  return getCategory(Number(result.lastInsertRowid))!;
}

export function updateCategory(id: number, name: string): Category | undefined {
  const db = getDb();
  const now = new Date().toISOString();
  db.prepare("UPDATE categories SET name = ?, updated_at = ? WHERE id = ?").run(
    name.trim(),
    now,
    id
  );
  return getCategory(id);
}

/** ลบหมวด — รายการที่อ้างอิงจะกลายเป็นไม่มีหมวด (ON DELETE SET NULL) */
export function deleteCategory(id: number): boolean {
  const result = getDb().prepare("DELETE FROM categories WHERE id = ?").run(id);
  return result.changes > 0;
}
