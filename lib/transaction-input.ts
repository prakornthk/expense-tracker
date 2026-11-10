import { getCategory } from "@/lib/categories";
import { todayBangkok } from "@/lib/datetime";
import type { TransactionType } from "@/lib/types";

export interface ValidatedTransactionInput {
  amount: number;
  type: TransactionType;
  category_id: number | null;
  date: string;
  note: string | null;
  client_id: string | null;
  created_at: string | null;
}

type ValidationResult =
  | { ok: true; value: ValidatedTransactionInput }
  | { ok: false; error: string; status: 400 | 404 };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_NOTE_LENGTH = 500;

/**
 * ตรวจ body ของรายการ (POST/PATCH ใช้ร่วมกัน) — amount เป็นสตางค์
 * date เว้นว่างได้ = วันนี้ตาม Asia/Bangkok (default ของจดด่วน)
 */
export function validateTransactionBody(body: {
  amount?: unknown;
  type?: unknown;
  category_id?: unknown;
  date?: unknown;
  note?: unknown;
  client_id?: unknown;
  created_at?: unknown;
}): ValidationResult {
  const amount = body.amount;
  if (typeof amount !== "number" || !Number.isInteger(amount) || amount <= 0) {
    return {
      ok: false,
      error: "จำนวนเงินต้องเป็นจำนวนบวก (หน่วยสตางค์)",
      status: 400,
    };
  }
  const type = body.type;
  if (type !== "income" && type !== "expense") {
    return {
      ok: false,
      error: "ประเภทต้องเป็น income หรือ expense",
      status: 400,
    };
  }
  let category_id: number | null = null;
  if (body.category_id !== null && body.category_id !== undefined) {
    if (typeof body.category_id !== "number" || !Number.isInteger(body.category_id)) {
      return { ok: false, error: "หมวดไม่ถูกต้อง", status: 400 };
    }
    if (!getCategory(body.category_id)) {
      return { ok: false, error: "ไม่พบหมวดนี้", status: 404 };
    }
    category_id = body.category_id;
  }
  const date =
    body.date === undefined || body.date === null || body.date === ""
      ? todayBangkok()
      : body.date;
  if (typeof date !== "string" || !DATE_RE.test(date)) {
    return {
      ok: false,
      error: "วันที่ต้องอยู่ในรูปแบบ YYYY-MM-DD",
      status: 400,
    };
  }
  let note: string | null = null;
  if (body.note !== null && body.note !== undefined) {
    if (typeof body.note !== "string") {
      return { ok: false, error: "โน้ตไม่ถูกต้อง", status: 400 };
    }
    note = body.note.trim();
    if (note.length > MAX_NOTE_LENGTH) {
      return {
        ok: false,
        error: `โน้ตยาวเกินไป (สูงสุด ${MAX_NOTE_LENGTH} ตัวอักษร)`,
        status: 400,
      };
    }
    if (!note) note = null;
  }
  // client_id: จากจด offline — sync ส่งซ้ำเพื่อ idempotency (server เจอ id เดิมคืนแถวเดิม)
  let client_id: string | null = null;
  if (body.client_id !== null && body.client_id !== undefined) {
    if (typeof body.client_id !== "string" || !body.client_id || body.client_id.length > 100) {
      return { ok: false, error: "client_id ไม่ถูกต้อง", status: 400 };
    }
    client_id = body.client_id;
  }
  // created_at: เวลาที่จดจริงบนเครื่อง (ISO) — ใช้ตอน sync รายการ offline
  let created_at: string | null = null;
  if (body.created_at !== null && body.created_at !== undefined) {
    if (
      typeof body.created_at !== "string" ||
      Number.isNaN(Date.parse(body.created_at))
    ) {
      return { ok: false, error: "created_at ไม่ถูกต้อง", status: 400 };
    }
    created_at = body.created_at;
  }
  return { ok: true, value: { amount, type, category_id, date, note, client_id, created_at } };
}

/** อ่าน JSON body — คืน null ถ้าพาร์สไม่ได้ */
export async function readJsonBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = await request.json();
    return body && typeof body === "object" ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
