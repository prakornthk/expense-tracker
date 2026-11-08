/**
 * ตัวตีความจดด่วน (Quick Entry parser) — pure function ไม่แตะ DB
 *
 * กติกา (ล็อกใน ATLA-586):
 * - ตัวเลขแรกในบรรทัด = จำนวนเงิน THB เสมอ แม้มีตัวเลขอื่นในโน้ต
 *   (เช่น `100 กาแฟ ร้านส่วนหน้า ตช.7` → จำนวน 100)
 * - ข้อความที่เหลือ = โน้ต
 * - หมวดทายจาก keyword ในตารางเรียนรู้ — เจอหลายคำเลือกคำที่เรียนล่าสุด
 *   (updated_at ใหม่สุด) ถ้าเท่ากันเลือกคำที่ยาวกว่า
 * - รับทศนิยม (`45.50`) และตัวคั่นพัน (`1,250`)
 */

export interface KeywordMapping {
  keyword: string;
  category_id: number;
  updated_at: string;
}

export interface QuickEntryParseResult {
  /** จำนวนเงินหน่วยสตางค์ — null ถ้าไม่มีตัวเลขในบรรทัด */
  amountSatang: number | null;
  /** จำนวนเงินแบบดิบตามที่พิมพ์ เช่น "1,250.75" */
  amountText: string | null;
  /** โน้ต = ข้อความที่เหลือหลังตัดจำนวนเงินออก */
  note: string;
  /** keyword ทั้งหมดในโน้ตที่อยู่ในตารางเรียนรู้ */
  matchedKeywords: string[];
  /** หมวดที่ระบบทาย — null ถ้าไม่มี keyword ใดตรง */
  predictedCategoryId: number | null;
}

const AMOUNT_RE = /(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?/;

function toSatang(raw: string): number {
  const value = Number.parseFloat(raw.replace(/,/g, ""));
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100);
}

function normalize(text: string): string {
  return text.toLowerCase().trim();
}

/** จับ keyword ทั้งหมดในโน้ต + เลือกหมวดที่จะทาย */
function matchKeywords(
  note: string,
  keywords: KeywordMapping[]
): { matched: string[]; predictedCategoryId: number | null } {
  const normalizedNote = normalize(note);
  const matched = keywords.filter((k) =>
    normalizedNote.includes(normalize(k.keyword))
  );
  if (matched.length === 0) return { matched: [], predictedCategoryId: null };
  // longest-match wins: ตัดคำที่เป็น substring ของคำอื่นที่ match ด้วยออกก่อน
  // (น้ำ ⊂ ค่าน้ำ/น้ำมัน, ชา ⊂ ชาบู) — ไม่งั้นเรียนซ้ำคำสั้นแล้วทายเบี่ยวทั้งกลุ่ม
  // ระหว่างตัวรอดจึงใช้ recency (เรียนล่าสุด) ก่อน แล้วความยาว tie-break
  const survivors = matched.filter(
    (k) =>
      !matched.some(
        (other) =>
          other.keyword !== k.keyword &&
          normalize(other.keyword).includes(normalize(k.keyword))
      )
  );
  const sorted = [...survivors].sort(
    (a, b) =>
      b.updated_at.localeCompare(a.updated_at) || b.keyword.length - a.keyword.length
  );
  return { matched: sorted.map((k) => k.keyword), predictedCategoryId: sorted[0].category_id };
}

export function parseQuickEntry(
  text: string,
  keywords: KeywordMapping[]
): QuickEntryParseResult {
  const trimmed = text.trim();
  const amountMatch = trimmed.match(AMOUNT_RE);
  if (!amountMatch) {
    return {
      amountSatang: null,
      amountText: null,
      note: trimmed,
      matchedKeywords: [],
      predictedCategoryId: null,
    };
  }
  const amountText = amountMatch[0];
  const before = trimmed.slice(0, amountMatch.index!);
  const after = trimmed.slice(amountMatch.index! + amountText.length);
  const note = `${before} ${after}`.replace(/\s+/g, " ").trim();
  const { matched, predictedCategoryId } = matchKeywords(note, keywords);
  return {
    amountSatang: toSatang(amountText),
    amountText,
    note,
    matchedKeywords: matched,
    predictedCategoryId,
  };
}
