import { NextRequest, NextResponse } from "next/server";
import { createCategory, listCategories, parseCategoryName } from "@/lib/categories";
import { readJsonBody } from "@/lib/transaction-input";

export async function GET() {
  return NextResponse.json(listCategories());
}

export async function POST(request: NextRequest) {
  const body = await readJsonBody(request);
  if (!body) {
    return NextResponse.json({ error: "รูปแบบคำขอไม่ถูกต้อง" }, { status: 400 });
  }
  const validated = parseCategoryName(body);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: validated.status });
  }
  try {
    return NextResponse.json(createCategory(validated.name), { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message.includes("UNIQUE")) {
      return NextResponse.json({ error: "มีหมวดชื่อนี้อยู่แล้ว" }, { status: 409 });
    }
    throw err;
  }
}
