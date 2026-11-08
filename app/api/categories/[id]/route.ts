import { NextRequest, NextResponse } from "next/server";
import {
  deleteCategory,
  getCategory,
  parseCategoryName,
  updateCategory,
} from "@/lib/categories";
import { readJsonBody } from "@/lib/transaction-input";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  const category = getCategory(Number(id));
  if (!category) {
    return NextResponse.json({ error: "ไม่พบหมวดนี้" }, { status: 404 });
  }
  return NextResponse.json(category);
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  const body = await readJsonBody(request);
  if (!body) {
    return NextResponse.json({ error: "รูปแบบคำขอไม่ถูกต้อง" }, { status: 400 });
  }
  const validated = parseCategoryName(body);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: validated.status });
  }
  const name = validated.name;
  const existing = getCategory(Number(id));
  if (!existing) {
    return NextResponse.json({ error: "ไม่พบหมวดนี้" }, { status: 404 });
  }
  try {
    const updated = updateCategory(Number(id), name);
    return NextResponse.json(updated);
  } catch (err) {
    if (err instanceof Error && err.message.includes("UNIQUE")) {
      return NextResponse.json({ error: "มีหมวดชื่อนี้อยู่แล้ว" }, { status: 409 });
    }
    throw err;
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  const deleted = deleteCategory(Number(id));
  if (!deleted) {
    return NextResponse.json({ error: "ไม่พบหมวดนี้" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
