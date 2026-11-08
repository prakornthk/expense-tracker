import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_CATEGORIES, DEFAULT_KEYWORDS } from "@/db/seed";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export type Database = Database.Database;

function defaultDbPath(): string {
  if (process.env.DB_PATH) return process.env.DB_PATH;
  return path.join(process.cwd(), "data", "expense.db");
}

let instance: Database | null = null;

export function getDb(): Database {
  if (instance) return instance;
  const dbPath = defaultDbPath();
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  instance = new Database(dbPath);
  instance.pragma("journal_mode = WAL");
  instance.pragma("foreign_keys = ON");
  migrateAndSeed(instance);
  return instance;
}

/** รัน SQL migrations ที่ยังไม่ได้ apply + seed ชุดเริ่มต้น (หมวด, keyword→หมวด) */
export function migrateAndSeed(db: Database): void {
  db.exec(
    "CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)"
  );
  const applied = new Set(
    (
      db.prepare("SELECT name FROM schema_migrations").all() as { name: string }[]
    ).map((r) => r.name)
  );
  const dir = path.join(__dirname, "..", "db", "migrations");
  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort();
  const now = new Date().toISOString();
  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = fs.readFileSync(path.join(dir, file), "utf8");
    const apply = db.transaction(() => {
      db.exec(sql);
      db.prepare(
        "INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?)"
      ).run(file, now);
    });
    apply();
  }
  seedDefaultCategories(db);
  seedDefaultKeywords(db);
}

export function seedDefaultCategories(db: Database): void {
  // seed ครั้งเดียวตอนติดตั้งครั้งแรกเท่านั้น — ผู้ใช้ลบหมวดทั้งหมดทิ้งแล้ว
  // ต้องคงเป็นความว่างต่อไปแม้ restart (ไม่ seed ซ้ำเมื่อตารางว่าง)
  const seeded = db
    .prepare("SELECT COUNT(*) AS n FROM schema_migrations WHERE name = ?")
    .get("seed:default-categories") as { n: number };
  if (seeded.n > 0) return;
  const count = db.prepare("SELECT COUNT(*) AS n FROM categories").get() as {
    n: number;
  };
  if (count.n > 0) return;
  const now = new Date().toISOString();
  const insert = db.prepare(
    "INSERT INTO categories (name, created_at, updated_at) VALUES (?, ?, ?)"
  );
  const seed = db.transaction(() => {
    for (const name of DEFAULT_CATEGORIES) insert.run(name, now, now);
    db.prepare(
      "INSERT INTO schema_migrations (name, applied_at) VALUES ('seed:default-categories', ?)"
    ).run(now);
  });
  seed();
}

function seedDefaultKeywords(db: Database): void {
  const seeded = db
    .prepare("SELECT COUNT(*) AS n FROM schema_migrations WHERE name = ?")
    .get("seed:default-keywords") as { n: number };
  if (seeded.n > 0) return;
  const now = new Date().toISOString();
  const insert = db.prepare(
    "INSERT INTO keyword_categories (keyword, category_id, updated_at) VALUES (?, ?, ?)"
  );
  const selectCategory = db.prepare(
    "SELECT id FROM categories WHERE name = ?"
  );
  const seed = db.transaction(() => {
    for (const [categoryName, keywords] of Object.entries(DEFAULT_KEYWORDS)) {
      const category = selectCategory.get(categoryName) as { id: number } | undefined;
      if (!category) continue;
      for (const keyword of keywords) insert.run(keyword, category.id, now);
    }
    db.prepare(
      "INSERT INTO schema_migrations (name, applied_at) VALUES ('seed:default-keywords', ?)"
    ).run(now);
  });
  seed();
}

/** สำหรับ test — ปิด connection เดิมเพื่อเปิด DB ใหม่ใน path อื่น */
export function closeDb(): void {
  if (instance) {
    instance.close();
    instance = null;
  }
}
