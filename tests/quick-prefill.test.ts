import { describe, expect, it } from "vitest";
import { readQuickPrefill } from "@/lib/quick-prefill";

describe("readQuickPrefill", () => {
  it("อ่าน text param พร้อมช่องว่างจาก URL-encoded ไทย (?text=60%20กาแฟ)", () => {
    const result = readQuickPrefill("/quick", "?text=60%20%E0%B8%81%E0%B8%B2%E0%B9%81%E0%B8%9F");
    expect(result.text).toBe("60 กาแฟ");
    expect(result.type).toBeNull();
  });

  it("trim ช่องว่างหัวท้ายของ text", () => {
    expect(readQuickPrefill("/quick", "?text=%2060%20%20").text).toBe("60");
  });

  it("type=income อ่านได้, type=expense อ่านได้", () => {
    expect(readQuickPrefill("/quick", "?text=100&type=income").type).toBe("income");
    expect(readQuickPrefill("/quick", "?text=100&type=expense").type).toBe("expense");
  });

  it("type ค่าอื่น → null (ค่า default จ่าย ไม่ pre-select)", () => {
    expect(readQuickPrefill("/quick", "?text=100&type=transfer").type).toBeNull();
  });

  it("ไม่มี param → text ว่าง type null (หน้าเหมือนเดิมทุกประการ)", () => {
    const result = readQuickPrefill("/quick", "");
    expect(result).toEqual({ text: "", type: null });
  });

  it("param อื่นไม่มีผล", () => {
    expect(readQuickPrefill("/quick", "?foo=60%20กาแฟ")).toEqual({ text: "", type: null });
  });

  it("หน้าอื่น (ไม่ใช่ /quick) ไม่อ่าน param — จดด่วนทุกหน้าไม่เปลี่ยนพฤติกรรม", () => {
    expect(readQuickPrefill("/transactions", "?text=60%20กาแฟ")).toEqual({ text: "", type: null });
    expect(readQuickPrefill("/quickx", "?text=60")).toEqual({ text: "", type: null });
  });
});
