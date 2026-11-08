import { NextRequest, NextResponse } from "next/server";
import { createTransaction, listTransactions } from "@/lib/transactions";
import { learnKeywordsFromNote } from "@/lib/keywords";
import { readJsonBody, validateTransactionBody } from "@/lib/transaction-input";

export async function GET() {
  return NextResponse.json(listTransactions());
}

export async function POST(request: NextRequest) {
  const body = await readJsonBody(request);
  if (!body) {
    return NextResponse.json({ error: "รูปแบบคำขอไม่ถูกต้อง" }, { status: 400 });
  }
  const validated = validateTransactionBody(body);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: validated.status });
  }
  const created = createTransaction(validated.value);
  if (created.category_id !== null && created.note) {
    learnKeywordsFromNote(created.note, created.category_id);
  }
  return NextResponse.json(created, { status: 201 });
}
