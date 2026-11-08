import { getDb } from "@/lib/db";

export interface Category {
  id: number;
  name: string;
  created_at: string;
  updated_at: string;
}

export interface CategoryWithUsage extends Category {
  transaction_count: number;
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
