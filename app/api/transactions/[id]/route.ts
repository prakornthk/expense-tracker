import { NextRequest, NextResponse } from "next/server";
import {
  deleteTransaction,
  getTransaction,
  updateTransaction,
} from "@/lib/transactions";
import { learnKeywordsFromNote } from "@/lib/keywords";
import { readJsonBody, validateTransactionBody } from "@/lib/transaction-input";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  const transaction = getTransaction(Number(id));
  if (!transaction) {
    return NextResponse.json({ error: "ไม่พบรายการนี้" }, { status: 404 });
  }
  return NextResponse.json(transaction);
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  const body = await readJsonBody(request);
  if (!body) {
    return NextResponse.json({ error: "รูปแบบคำขอไม่ถูกต้อง" }, { status: 400 });
  }
  const existing = getTransaction(Number(id));
  if (!existing) {
    return NextResponse.json({ error: "ไม่พบรายการนี้" }, { status: 404 });
  }
  const validated = validateTransactionBody(body);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: validated.status });
  }
  const updated = updateTransaction(Number(id), validated.value);
  if (updated && updated.category_id !== null && updated.note) {
    // เรียนรู้จากการแก้: ผู้ใช้เปลี่ยนหมวด → จำ keyword ในโน้ต → หมวดใหม่
    learnKeywordsFromNote(updated.note, updated.category_id);
  }
  return NextResponse.json(updated);
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  const deleted = deleteTransaction(Number(id));
  if (!deleted) {
    return NextResponse.json({ error: "ไม่พบรายการนี้" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
