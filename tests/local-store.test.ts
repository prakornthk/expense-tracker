import { describe, expect, it, vi } from "vitest";
import {
  countRows,
  ensureSeeded,
  getTransaction,
  learnFromNote,
  listKeywords,
  quickEntry,
  updateTransaction,
} from "@/lib/local-store";

/** หา category id จากชื่อ (seed เริ่มต้น 8 หมวดตามลำดับ db/seed.ts) */
async function categoryIdByName(name: string): Promise<number> {
  const { listCategories } = await import("@/lib/local-store");
  const cats = await listCategories();
  const found = cats.find((c) => c.name === name);
  if (!found) throw new Error(`ไม่พบหมวด ${name}`);
  return found.id;
}

describe("seed ครั้งแรก", () => {
  it("ฐานเปล่า → seed 8 หมวด + keyword เริ่มต้นครบ", async () => {
    await ensureSeeded();
    const counts = await countRows();
    expect(counts.categories).toBe(8);
    expect(counts.keywordCategories).toBeGreaterThan(0);
  });

  it("seed ซ้ำไม่เพิ่มแถว", async () => {
    await ensureSeeded();
    const first = await countRows();
    await ensureSeeded();
    expect(await countRows()).toEqual(first);
  });
});

describe("จดด่วน (AC5)", () => {
  it("พิมพ์ `60 กาแฟ` → บาท 60, หมวดถูกต้องจาก keyword เริ่มต้น, เก็บเป็นบาท", async () => {
    await ensureSeeded();
    const result = await quickEntry("60 กาแฟ");
    expect(result.amount).toBe(60);
    expect(result.note).toBe("กาแฟ");
    expect(result.category_name).toBe("อาหาร/เครื่องดื่ม");
    expect(result.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("ปัดทศนิยมเป็นบาทตรง (45.50 ชา → 45.5)", async () => {
    await ensureSeeded();
    const result = await quickEntry("45.50 ชา");
    expect(result.amount).toBe(45.5);
    expect(result.category_name).toBe("อาหาร/เครื่องดื่ม");
  });

  it("ไม่มีตัวเลข → StoreError", async () => {
    await ensureSeeded();
    await expect(quickEntry("กาแฟ")).rejects.toThrow();
  });
});

describe("keyword learning (AC6 — มติ 8)", () => {
  it("(a) เรียนโน้ตทั้งประโยคเป็นคำใหม่ แล้วจดซ้ำด้วยคำนั้นได้หมวดถูกต้องบน DB เปล่า", async () => {
    await ensureSeeded();
    // จดครั้งแรก ไม่มี keyword ตรง → ไม่มีหมวด
    const first = await quickEntry("60 ครูสอนพิเศษลูกสาว");
    expect(first.category_id).toBeNull();
    // ผู้ใช้แก้หมวด → เรียนโน้ตทั้งประโยคเป็นคำใหม่
    const education = await categoryIdByName("ลงทุน");
    await updateTransaction(first.id, {
      amount: 60,
      type: "expense",
      category_id: education,
      date: first.date,
      note: "ครูสอนพิเศษลูกสาว",
    });
    // จดซ้ำด้วยโน้ตเดิม → ทายถูก
    const second = await quickEntry("120 ครูสอนพิเศษลูกสาว");
    expect(second.category_id).toBe(education);
  });

  it("(b) filter `includes && category_id !== ใหม่` — เรียนเฉพาะคำที่ map หมวดต่าง", async () => {
    await ensureSeeded();
    const keywordsBefore = await listKeywords();
    const coffeeKeyword = keywordsBefore.find((k) => k.keyword === "กาแฟ")!;
    const foodId = coffeeKeyword.category_id;
    const travel = await categoryIdByName("เดินทาง");
    // โน้ตมี "กาแฟ" (map อาหาร) — แก้ไปเดินทาง → "กาแฟ" ต้องเรียนใหม่เป็นเดินทาง
    const tx = await quickEntry("60 กาแฟ");
    await updateTransaction(tx.id, {
      amount: 60,
      type: "expense",
      category_id: travel,
      date: tx.date,
      note: "กาแฟ",
    });
    const keywordsAfter = await listKeywords();
    expect(keywordsAfter.find((k) => k.keyword === "กาแฟ")!.category_id).toBe(travel);
    // แก้กลับเป็นหมวดเดิม → เรียนกลับ
    await updateTransaction(tx.id, {
      amount: 60,
      type: "expense",
      category_id: foodId,
      date: tx.date,
      note: "กาแฟ",
    });
    const reverted = await listKeywords();
    expect(reverted.find((k) => k.keyword === "กาแฟ")!.category_id).toBe(foodId);
  });

  it("(c) churn guard — แก้รายการโดยไม่เปลี่ยนหมวด ต้องไม่ตุ๋น updated_at", async () => {
    await ensureSeeded();
    const keywordsBefore = await listKeywords();
    const coffeeBefore = keywordsBefore.find((k) => k.keyword === "กาแฟ")!;
    const tx = await quickEntry("60 กาแฟ");
    await updateTransaction(tx.id, {
      amount: 65,
      type: "expense",
      category_id: coffeeBefore.category_id,
      date: tx.date,
      note: "กาแฟ",
    });
    const coffeeAfter = (await listKeywords()).find((k) => k.keyword === "กาแฟ")!;
    expect(coffeeAfter.updated_at).toBe(coffeeBefore.updated_at);
    expect(coffeeAfter.category_id).toBe(coffeeBefore.category_id);
  });

  it("learnFromNote เพิ่มคำใหม่เมื่อโน้ตยังไม่เป็น keyword", async () => {
    await ensureSeeded();
    const before = await countRows();
    const cat = await categoryIdByName("สุขภาพ");
    await learnFromNote("ซื้อยาแก้ปวดหัวที่ร้านข้างบ้าน", cat);
    const after = await countRows();
    expect(after.keywordCategories).toBe(before.keywordCategories + 1);
  });
});

describe("แก้ไข/ลบรายการ", () => {
  it("แก้ยอดและโน้ตสำเร็จ", async () => {
    await ensureSeeded();
    const tx = await quickEntry("60 กาแฟ");
    const updated = await updateTransaction(tx.id, {
      amount: 80,
      type: "expense",
      category_id: tx.category_id,
      date: tx.date,
      note: "กาแฟแก้แล้ว",
    });
    expect(updated.amount).toBe(80);
    expect(updated.note).toBe("กาแฟแก้แล้ว");
    expect((await getTransaction(tx.id))?.amount).toBe(80);
  });

  it("ลบรายการแล้วจำนวนลดลง", async () => {
    const { deleteTransaction, listTransactions } = await import("@/lib/local-store");
    await ensureSeeded();
    const tx = await quickEntry("60 กาแฟ");
    expect(await deleteTransaction(tx.id)).toBe(true);
    await expect(listTransactions()).resolves.toHaveLength(0);
    expect(await deleteTransaction(tx.id)).toBe(false);
  });
});

describe("จดย้อนวัน — token วันใน parser (ATLA-858)", () => {
  // 2026-12-03 04:00 UTC = 11:00 กรุงเทพฯ = วันพฤหัสบดี 2026-12-03
  const THU = new Date("2026-12-03T04:00:00Z");

  it("`เมื่อวาน 60 กาแฟ` → เก็บวันเมื่อวาน โน้ตคงคำเต็ม ทายหมวดปกติ", async () => {
    await ensureSeeded();
    const result = await quickEntry("เมื่อวาน 60 กาแฟ", "expense", THU);
    expect(result.date).toBe("2026-12-02");
    expect(result.amount).toBe(60);
    expect(result.note).toBe("เมื่อวาน กาแฟ");
    expect(result.category_name).toBe("อาหาร/เครื่องดื่ม");
  });

  it("ไม่มี token → วันนี้เหมือนเดิม (regression guard)", async () => {
    await ensureSeeded();
    const result = await quickEntry("60 กาแฟ", "expense", THU);
    expect(result.date).toBe("2026-12-03");
  });

  it("รายการจดย้อนเก็บวันจริงใน DB (AC11 — โผล่ถูกกลุ่มวันเมื่อวานใน /list)", async () => {
    const { listTransactions } = await import("@/lib/local-store");
    await ensureSeeded();
    const tx = await quickEntry("ค่ามื้อเมื่อวาน 50", "expense", THU);
    const row = (await listTransactions()).find((r) => r.id === tx.id)!;
    expect(row.date).toBe("2026-12-02");
    expect(row.note).toBe("ค่ามื้อเมื่อวาน");
  });

  it("ไม่มีจำนวนเงินแม้มี token → error เดิม (AC9)", async () => {
    await ensureSeeded();
    await expect(quickEntry("เมื่อวาน กาแฟ", "expense", THU)).rejects.toThrow(
      "ไม่พบจำนวนเงิน"
    );
  });

  it("keyword learning ผ่าน edit flow ทำงานถูกกับโน้ตที่มี token (AC7)", async () => {
    await ensureSeeded();
    const first = await quickEntry("80 ครูสอนพิเศษลูกสาวเมื่อวาน", "expense", THU);
    expect(first.category_id).toBeNull();
    expect(first.date).toBe("2026-12-02");
    const investment = await categoryIdByName("ลงทุน");
    await updateTransaction(first.id, {
      amount: 80,
      type: "expense",
      category_id: investment,
      date: first.date,
      note: "ครูสอนพิเศษลูกสาวเมื่อวาน",
    });
    const second = await quickEntry("120 ครูสอนพิเศษลูกสาวเมื่อวาน", "expense", THU);
    expect(second.category_id).toBe(investment);
  });

  it("now ที่ส่งเข้า quickEntry ต้องผูกขาดกับ token resolution — แม้นาฬิกาจริง (fake ไว้) ไปทางอื่น (guard time-bomb)", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      // นาฬิกาที่ parser ควรมองไม่เห็น = ศุกร์ 2026-12-04
      vi.setSystemTime(new Date("2026-12-04T04:00:00Z"));
      await ensureSeeded();
      // แต่ quickEntry รับ now = พฤหัส 2026-12-03 ชัดเจน → token ต้อง resolve ตาม now
      const result = await quickEntry(
        "เมื่อวาน 60 กาแฟ",
        "expense",
        new Date("2026-12-03T04:00:00Z")
      );
      expect(result.date).toBe("2026-12-02");
      expect(result.note).toBe("เมื่อวาน กาแฟ");
    } finally {
      vi.useRealTimers();
    }
  });

  it("production path เรียกแบบไม่ส่ง now → ทั้งวันที่และ token ใช้นาฬิกาเดียวกัน (fake clock 2026-12-04 ต้องได้เมื่อวาน 2026-12-03)", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2026-12-04T04:00:00Z")); // ศุกร์ 11:00 กรุงเทพฯ
      await ensureSeeded();
      const result = await quickEntry("เมื่อวาน 60 กาแฟ");
      expect(result.date).toBe("2026-12-03");
      expect(result.note).toBe("เมื่อวาน กาแฟ");
    } finally {
      vi.useRealTimers();
    }
  });
});
