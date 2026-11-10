import { NextRequest, NextResponse } from "next/server";
import { listKeywords } from "@/lib/keywords";
import { parseQuickEntry } from "@/lib/parser";
import { createTransaction } from "@/lib/transactions";
import { todayBangkok } from "@/lib/datetime";
import { readJsonBody } from "@/lib/transaction-input";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * จดด่วน: รับข้อความบรรทัดเดียว (`60 กาแฟ`) — ตัวเลขแรก = จำนวนเงิน (THB),
 * ข้อความที่เหลือ = โน้ต, ทายหมวดจากตารางเรียนรู้ keyword→หมวด
 * default: วันที่ = วันนี้ (Asia/Bangkok), ประเภท = รายจ่าย (สลับรายรับได้ก่อน Enter)
 * จด offline: client ส่ง client_id (idempotent sync), date + created_at ตามที่จดจริงมาด้วยได้
 */
export async function POST(request: NextRequest) {
  const body = await readJsonBody(request);
  if (!body) {
    return NextResponse.json({ error: "รูปแบบคำขอไม่ถูกต้อง" }, { status: 400 });
  }
  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (!text) {
    return NextResponse.json({ error: "กรุณาพิมพ์รายการ" }, { status: 400 });
  }
  const type = body.type === "income" ? "income" : "expense";
  let date = todayBangkok();
  if (body.date !== null && body.date !== undefined && body.date !== "") {
    if (typeof body.date !== "string" || !DATE_RE.test(body.date)) {
      return NextResponse.json(
        { error: "วันที่ต้องอยู่ในรูปแบบ YYYY-MM-DD" },
        { status: 400 }
      );
    }
    date = body.date;
  }
  let client_id: string | null = null;
  if (body.client_id !== null && body.client_id !== undefined) {
    if (typeof body.client_id !== "string" || !body.client_id || body.client_id.length > 100) {
      return NextResponse.json({ error: "client_id ไม่ถูกต้อง" }, { status: 400 });
    }
    client_id = body.client_id;
  }
  let created_at: string | null = null;
  if (body.created_at !== null && body.created_at !== undefined) {
    if (typeof body.created_at !== "string" || Number.isNaN(Date.parse(body.created_at))) {
      return NextResponse.json({ error: "created_at ไม่ถูกต้อง" }, { status: 400 });
    }
    created_at = body.created_at;
  }
  const parsed = parseQuickEntry(text, listKeywords());
  if (parsed.amountSatang === null || parsed.amountSatang <= 0) {
    return NextResponse.json(
      { error: "ไม่พบจำนวนเงิน — พิมพ์จำนวนนำหน้า เช่น 60 กาแฟ" },
      { status: 400 }
    );
  }
  const created = createTransaction({
    amount: parsed.amountSatang,
    type,
    category_id: parsed.predictedCategoryId,
    date,
    note: parsed.note || null,
    client_id,
    created_at,
  });
  return NextResponse.json(created, { status: 201 });
}
