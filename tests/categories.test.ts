import { describe, expect, it } from "vitest";
import {
  createCategory,
  deleteCategory,
  getCategory,
  listCategories,
  updateCategory,
} from "@/lib/categories";

describe("categories CRUD", () => {
  it("เพิ่มหมวดใหม่ได้", () => {
    const created = createCategory("ค่าเช่า");
    expect(created.id).toBeGreaterThan(0);
    expect(created.name).toBe("ค่าเช่า");
    expect(getCategory(created.id)?.name).toBe("ค่าเช่า");
  });

  it("ชื่อซ้ำ → SQLite บังคับ UNIQUE (API แปลงเป็น 409)", () => {
    createCategory("ค่าเช่า");
    expect(() => createCategory("ค่าเช่า")).toThrow(/UNIQUE/);
  });

  it("แก้ชื่อหมวดได้", () => {
    const created = createCategory("ชื่อเก่า");
    const updated = updateCategory(created.id, "ชื่อใหม่");
    expect(updated?.name).toBe("ชื่อใหม่");
    expect(listCategories().find((c) => c.id === created.id)?.name).toBe(
      "ชื่อใหม่"
    );
  });

  it("ลบหมวดได้ และลบซ้ำครั้งที่สอง → false", () => {
    const created = createCategory("จะลบ");
    expect(deleteCategory(created.id)).toBe(true);
    expect(deleteCategory(created.id)).toBe(false);
    expect(getCategory(created.id)).toBeUndefined();
  });

  it("list ครบ 8 หมวด seed + มี transaction_count = 0", () => {
    const all = listCategories();
    expect(all).toHaveLength(8);
    expect(all.every((c) => c.transaction_count === 0)).toBe(true);
  });
});
