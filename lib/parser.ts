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
 *
 * Token วัน (ATLA-858):
 * - `เมื่อวาน` และชื่อวัน จ–อา ตั้งวันที่รายการ แต่คงคำไว้ในโน้ตเต็ม ๆ
 *   (ตัดออกจะทำโน้ตเสียความหมาย + keyword learning เพี้ยน)
 * - Token หลายตัวในบรรทัด: ตัวแรกในบรรทัดชนะ ตัวที่เหลือเป็นโน้ตธรรมดา
 */

import { addDaysBangkok, bangkokDow, todayBangkok } from "@/lib/datetime";

export interface KeywordMapping {
  keyword: string;
  category_id: number;
  updated_at: string;
}

export type DateTokenKind = "yesterday" | "weekday";

export interface DateToken {
  kind: DateTokenKind;
  /** คำในบรรทัดที่โดน — คงอยู่ในโน้ตครบ ไม่ตัดออก */
  token: string;
  /** วันที่ resolve แล้ว YYYY-MM-DD ตามปฏิทิน Asia/Bangkok */
  date: string;
}

export interface QuickEntryParseResult {
  /** จำนวนเงินหน่วยสตางค์ — null ถ้าไม่มีตัวเลขในบรรทัด */
  amountSatang: number | null;
  /** จำนวนเงินแบบดิบตามที่พิมพ์ เช่น "1,250.75" */
  amountText: string | null;
  /** โน้ต = ข้อความที่เหลือหลังตัดจำนวนเงินออก (token วันคงอยู่ครบ) */
  note: string;
  /** keyword ทั้งหมดในโน้ตที่อยู่ในตารางเรียนรู้ */
  matchedKeywords: string[];
  /** หมวดที่ระบบทาย — null ถ้าไม่มี keyword ใดตรง */
  predictedCategoryId: number | null;
  /** token วันตัวแรกในบรรทัด — null ถ้าไม่มี token (= วันนี้ตามเดิม) */
  dateToken: DateToken | null;
}

const AMOUNT_RE = /(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?/;

const YESTERDAY_TOKEN = "เมื่อวาน";

/**
 * ชุดคำวันในสัปดาห์ที่รับ (ชัดเจนในโค้ดตาม AC4) — รูปย่อและชื่อเต็ม
 * match แบบ standalone เท่านั้น: คั่นด้วยช่องว่างหรืออยู่ต้น/จบบรรทัด
 * เหตุผล: รูปย่อตัวอักษรเดียวซ้อนในคำทั่วไปได้ ("อาหาร" ⊃ "อา",
 * "จันทร์แดง" ⊃ "จันทร์") — match กลางคำจะทายวันเพี้ยนรายวัน
 */
const WEEKDAY_TOKENS: { dow: number; words: string[] }[] = [
  { dow: 1, words: ["จันทร์", "จ"] },
  { dow: 2, words: ["อังคาร", "อ"] },
  { dow: 3, words: ["พุธ", "พ"] },
  { dow: 4, words: ["พฤหัสบดี", "พฤหัส", "พฤ"] },
  { dow: 5, words: ["ศุกร์", "ศ"] },
  { dow: 6, words: ["เสาร์", "ส"] },
  { dow: 0, words: ["อาทิตย์", "อา"] },
];

interface DateTokenHit {
  start: number;
  token: string;
  kind: DateTokenKind;
  dow?: number;
}

/**
 * หา token วันตัวแรกในบรรทัด (index ต่ำสุดชนะ, index เท่ากันคำยาวชนะ)
 * - `เมื่อวาน` match ทุกตำแหน่งรวมกลางคำ — ภาษาไทยไม่เว้นวรรคระหว่างคำ
 *   (AC2: `ค่ามื้อเมื่อวาน 50` ต้องโดน)
 * - ชื่อวัน match standalone เท่านั้น
 */
function scanDateToken(line: string): DateTokenHit | null {
  let best: DateTokenHit | null = null;
  const yesterdayAt = line.indexOf(YESTERDAY_TOKEN);
  if (yesterdayAt !== -1) {
    best = { start: yesterdayAt, token: YESTERDAY_TOKEN, kind: "yesterday" };
  }
  for (const { dow, words } of WEEKDAY_TOKENS) {
    for (const word of words) {
      let idx = line.indexOf(word);
      while (idx !== -1) {
        const beforeOk = idx === 0 || /\s/.test(line[idx - 1]!);
        const afterOk =
          idx + word.length === line.length || /\s/.test(line[idx + word.length]!);
        if (beforeOk && afterOk) {
          if (
            !best ||
            idx < best.start ||
            (idx === best.start && word.length > best.token.length)
          ) {
            best = { start: idx, token: word, kind: "weekday", dow };
          }
          break;
        }
        idx = line.indexOf(word, idx + 1);
      }
    }
  }
  return best;
}

/**
 * ชื่อวัน → วันที่ล่าสุดของชื่อวันนั้นที่ผ่านมาแล้ว (AC3):
 * ตรงวันนี้เลื่อนไป 7 วันก่อน — ชื่อวันหมายถึงอดีตเสมอ เพราะ
 * default วันนี้อยู่แล้ว ไม่มีเหตุผลให้ token แปลว่าวันนี้
 */
function resolveWeekdayDate(now: Date, dow: number): string {
  const daysBack = ((bangkokDow(now) - dow + 7) % 7) || 7;
  return addDaysBangkok(todayBangkok(now), -daysBack);
}

function toDateToken(hit: DateTokenHit, now: Date): DateToken {
  const date =
    hit.kind === "yesterday"
      ? addDaysBangkok(todayBangkok(now), -1)
      : resolveWeekdayDate(now, hit.dow!);
  return { kind: hit.kind, token: hit.token, date };
}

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
  keywords: KeywordMapping[],
  now: Date = new Date()
): QuickEntryParseResult {
  const trimmed = text.trim();
  const tokenHit = scanDateToken(trimmed);
  const dateToken = tokenHit ? toDateToken(tokenHit, now) : null;
  const amountMatch = trimmed.match(AMOUNT_RE);
  if (!amountMatch) {
    return {
      amountSatang: null,
      amountText: null,
      note: trimmed,
      matchedKeywords: [],
      predictedCategoryId: null,
      dateToken,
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
    dateToken,
  };
}
