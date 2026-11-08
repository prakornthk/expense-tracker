import { NextRequest, NextResponse } from "next/server";
import { createCategory, listCategories } from "@/lib/categories";

export async function GET() {
  return NextResponse.json(listCategories());
}

export async function POST(request: NextRequest) {
  let body: { name?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "รูปแบบคำขอไม่ถูกต้อง" }, { status: 400 });
  }
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name) {
    return NextResponse.json({ error: "กรุณาตั้งชื่อหมวด" }, { status: 400 });
  }
  if (name.length > 100) {
    return NextResponse.json({ error: "ชื่อหมวดยาวเกินไป (สูงสุด 100 ตัวอักษร)" }, { status: 400 });
  }
  try {
    return NextResponse.json(createCategory(name), { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message.includes("UNIQUE")) {
      return NextResponse.json({ error: "มีหมวดชื่อนี้อยู่แล้ว" }, { status: 409 });
    }
    throw err;
  }
}
