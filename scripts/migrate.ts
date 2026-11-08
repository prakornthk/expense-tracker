import { getDb, closeDb } from "@/lib/db";

const db = getDb();
const migrations = db
  .prepare("SELECT name FROM schema_migrations ORDER BY name")
  .all() as { name: string }[];
const categoryCount = (
  db.prepare("SELECT COUNT(*) AS n FROM categories").get() as { n: number }
).n;

console.log("Applied migrations:", migrations.map((m) => m.name).join(", "));
console.log("Categories:", categoryCount);
closeDb();
