import { getDb } from "@/lib/db";
import type { KeywordMapping } from "@/lib/parser";

export function listKeywords(): KeywordMapping[] {
  return getDb()
    .prepare(
      "SELECT keyword, category_id, updated_at FROM keyword_categories ORDER BY keyword"
    )
    .all() as KeywordMapping[];
}

/**
 * เรียนรู้จากการแก้: หา keyword ทั้งหมดในโน้ตที่อยู่ในตารางเรียนรู้
 * แล้วจำ keyword→หมวดใหม่ (category ที่ผู้ใช้เลือก) ใช้ทายครั้งถัดไป
 * keyword ที่ยังไม่อยู่ในตารางไม่ถูกเพิ่ม (เรียนจากคำที่ระบบรู้จักเท่านั้น)
 */
export function learnKeywordsFromNote(
  note: string,
  categoryId: number
): void {
  if (!note.trim()) return;
  const keywords = listKeywords();
  const now = new Date().toISOString();
  const db = getDb();
  const lowerNote = note.toLowerCase();
  // ข้าม keyword ที่ map หมวดนี้อยู่แล้ว — ไม่ churn updated_at
  // (updated_at เป็น tie-break ของ parser) เมื่อแก้รายการซ้ำโดยไม่เปลี่ยนหมวด
  const known = keywords.filter(
    (k) => lowerNote.includes(k.keyword.toLowerCase()) && k.category_id !== categoryId
  );
  const update = db.prepare(
    "UPDATE keyword_categories SET category_id = ?, updated_at = ? WHERE keyword = ?"
  );
  const apply = db.transaction(() => {
    for (const k of known) update.run(categoryId, now, k.keyword);
  });
  apply();
}
