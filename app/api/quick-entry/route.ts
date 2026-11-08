import { NextRequest, NextResponse } from "next/server";
import { listKeywords } from "@/lib/keywords";
import { parseQuickEntry } from "@/lib/parser";
import { createTransaction } from "@/lib/transactions";
import { todayBangkok } from "@/lib/datetime";
import { readJsonBody } from "@/lib/transaction-input";

/**
 * จดด่วน: รับข้อความบรรทัดเดียว (`60 กาแฟ`) — ตัวเลขแรก = จำนวนเงิน (THB),
 * ข้อความที่เหลือ = โน้ต, ทายหมวดจากตารางเรียนรู้ keyword→หมวด
 * default: วันที่ = วันนี้ (Asia/Bangkok), ประเภท = รายจ่าย (สลับรายรับได้ก่อน Enter)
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
    date: todayBangkok(),
    note: parsed.note || null,
  });
  return NextResponse.json(created, { status: 201 });
}
