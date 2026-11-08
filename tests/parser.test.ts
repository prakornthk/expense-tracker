import { describe, expect, it } from "vitest";
import { parseQuickEntry, type KeywordMapping } from "@/lib/parser";

const KEYWORDS: KeywordMapping[] = [
  { keyword: "กาแฟ", category_id: 1, updated_at: "2026-11-01T00:00:00Z" },
  { keyword: "ชา", category_id: 1, updated_at: "2026-11-01T00:00:00Z" },
  { keyword: "ขนม", category_id: 1, updated_at: "2026-11-01T00:00:00Z" },
  { keyword: "ค่าไฟ", category_id: 3, updated_at: "2026-11-01T00:00:00Z" },
  { keyword: "ค่าเน็ต", category_id: 3, updated_at: "2026-11-01T00:00:00Z" },
  { keyword: "grab", category_id: 2, updated_at: "2026-11-01T00:00:00Z" },
];

describe("parser: จำนวนเงิน", () => {
  it("ตัวเลขแรก = จำนวนเงิน, ที่เหลือ = โน้ต (60 กาแฟ)", () => {
    const result = parseQuickEntry("60 กาแฟ", KEYWORDS);
    expect(result.amountSatang).toBe(6000);
    expect(result.amountText).toBe("60");
    expect(result.note).toBe("กาแฟ");
  });

  it("ตัวเลขแรกเป็นจำนวนเงินเสมอ แม้มีตัวเลขอื่นในโน้ต (100 กาแฟ ร้านส่วนหน้า ตช.7)", () => {
    const result = parseQuickEntry("100 กาแฟ ร้านส่วนหน้า ตช.7", KEYWORDS);
    expect(result.amountSatang).toBe(10000);
    expect(result.note).toBe("กาแฟ ร้านส่วนหน้า ตช.7");
  });

  it("รับทศนิยม 45.50 → 4550 สตางค์", () => {
    const result = parseQuickEntry("45.50 ชา", KEYWORDS);
    expect(result.amountSatang).toBe(4550);
    expect(result.note).toBe("ชา");
  });

  it("รับตัวคั่นพัน 1,250.75 → 125075 สตางค์", () => {
    const result = parseQuickEntry("1,250.75 ค่าไฟ", KEYWORDS);
    expect(result.amountSatang).toBe(125075);
  });

  it("ไม่มีตัวเลข → amountSatang = null", () => {
    const result = parseQuickEntry("กาแฟ", KEYWORDS);
    expect(result.amountSatang).toBeNull();
    expect(result.amountText).toBeNull();
    expect(result.note).toBe("กาแฟ");
  });

  it("จำนวนเงินมาท้ายบรรทัดก็อ่านได้", () => {
    const result = parseQuickEntry("ค่าเน็ต 500", KEYWORDS);
    expect(result.amountSatang).toBe(50000);
    expect(result.note).toBe("ค่าเน็ต");
  });

  it("โน้ตเว้นวรรคซ้ำจะถูกยุบเหลือช่องเดียว", () => {
    const result = parseQuickEntry("  60    กาแฟ   แกล้า  ", KEYWORDS);
    expect(result.note).toBe("กาแฟ แกล้า");
  });
});

describe("parser: ทายหมวดจาก keyword", () => {
  it("กาแฟ → หมวดที่ตารางบอก (อาหาร/เครื่องดื่ม)", () => {
    const result = parseQuickEntry("60 กาแฟ", KEYWORDS);
    expect(result.matchedKeywords).toContain("กาแฟ");
    expect(result.predictedCategoryId).toBe(1);
  });

  it("ค่าไฟ → บิล/ค่าสาธารณูปโภค", () => {
    const result = parseQuickEntry("500 ค่าไฟ", KEYWORDS);
    expect(result.predictedCategoryId).toBe(3);
  });

  it("ไม่มี keyword ตรง → predictedCategoryId = null", () => {
    const result = parseQuickEntry("60 ค่าเช่าบ้าน", KEYWORDS);
    expect(result.matchedKeywords).toHaveLength(0);
    expect(result.predictedCategoryId).toBeNull();
  });

  it("เจอหลาย keyword → เลือกคำที่เรียนล่าสุด", () => {
    const learned: KeywordMapping[] = [
      { ...KEYWORDS[0] }, // กาแฟ → 1
      { keyword: "ขนม", category_id: 7, updated_at: "2026-11-05T00:00:00Z" },
    ];
    const result = parseQuickEntry("60 กาแฟ ขนม", learned);
    expect(result.matchedKeywords).toContain("กาแฟ");
    expect(result.predictedCategoryId).toBe(7);
  });

  it("เท่ากันทั้ง updated_at → เลือก keyword ที่ยาวกว่า", () => {
    const same: KeywordMapping[] = [
      { keyword: "ค่า", category_id: 8, updated_at: "2026-11-01T00:00:00Z" },
      { keyword: "ค่าไฟ", category_id: 3, updated_at: "2026-11-01T00:00:00Z" },
    ];
    const result = parseQuickEntry("500 ค่าไฟ", same);
    expect(result.predictedCategoryId).toBe(3);
  });
});

describe("parser: substring filter (longest-match wins ก่อน recency)", () => {
  // Repro จาก review: เรียนซ้ำคำสั้นที่เป็น substring ของคำยาว
  // (น้ำ ⊂ ค่าน้ำ/น้ำมัน, ชา ⊂ ชาบู) → recency เดิมชนะความยาวแล้วทายผิด
  const learnedShort: KeywordMapping[] = [
    { keyword: "ค่าน้ำ", category_id: 3, updated_at: "2026-11-01T00:00:00Z" }, // บิล
    { keyword: "น้ำมัน", category_id: 2, updated_at: "2026-11-01T00:00:00Z" }, // เดินทาง
    { keyword: "น้ำ", category_id: 7, updated_at: "2026-11-05T00:00:00Z" }, // ผู้ใช้เรียน น้ำ → ลงทุน (ใหม่กว่า)
  ];

  it("ค่าน้ำ คง บิล แม้เรียน น้ำ ไปหมวดใหม่แล้ว", () => {
    expect(parseQuickEntry("500 ค่าน้ำ", learnedShort).predictedCategoryId).toBe(3);
  });

  it("น้ำมัน คง เดินทาง แม้เรียน น้ำ ไปหมวดใหม่แล้ว", () => {
    expect(parseQuickEntry("300 น้ำมัน", learnedShort).predictedCategoryId).toBe(2);
  });

  it("คำสั้นที่ยัง match โดดๆ ยังทายตามที่เรียน (น้ำ → หมวดใหม่)", () => {
    expect(parseQuickEntry("30 น้ำ", learnedShort).predictedCategoryId).toBe(7);
  });

  it("ชาบู คง อาหาร แม้เรียน ชา ไปหมวดอื่น", () => {
    const learned: KeywordMapping[] = [
      { keyword: "ชาบู", category_id: 1, updated_at: "2026-11-01T00:00:00Z" },
      { keyword: "ชา", category_id: 7, updated_at: "2026-11-05T00:00:00Z" },
    ];
    expect(parseQuickEntry("200 ชาบู", learned).predictedCategoryId).toBe(1);
    expect(parseQuickEntry("20 ชาเขียว", learned).predictedCategoryId).toBe(7);
  });

  it("คำที่ไม่ซ้อนกันยังใช้ recency ตามเดิม (กาแฟ เก่า / ขนม เรียนใหม่ → หมวดใหม่)", () => {
    const keywords: KeywordMapping[] = [
      { keyword: "กาแฟ", category_id: 1, updated_at: "2026-11-01T00:00:00Z" },
      { keyword: "ขนม", category_id: 7, updated_at: "2026-11-05T00:00:00Z" },
    ];
    expect(parseQuickEntry("60 กาแฟ ขนม", keywords).predictedCategoryId).toBe(7);
  });

  it("จับ keyword ภาษาอังกฤษแบบไม่สนตัวพิมพ์ (GRAB)", () => {
    const result = parseQuickEntry("120 GRAB กลับบ้าน", KEYWORDS);
    expect(result.predictedCategoryId).toBe(2);
    expect(result.note).toBe("GRAB กลับบ้าน");
  });
});
