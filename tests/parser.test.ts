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

/* ---------- token วัน (ATLA-858) ---------- */
// วันอ้างอิง: 2026-12-03 04:00 UTC = 11:00 กรุงเทพฯ = วันพฤหัสบดี 2026-12-03
const THU = new Date("2026-12-03T04:00:00Z");
// 2026-12-09 04:00 UTC = วันพุธ 2026-12-09 (เคสชื่อวันตรงวันนี้)
const WED = new Date("2026-12-09T04:00:00Z");

describe("parser: token เมื่อวาน", () => {
  it("AC1: `เมื่อวาน 60 กาแฟ` → วันเมื่อวาน, จำนวน 60, ทายหมวดจาก กาแฟ ปกติ", () => {
    const result = parseQuickEntry("เมื่อวาน 60 กาแฟ", KEYWORDS, THU);
    expect(result.dateToken?.date).toBe("2026-12-02");
    expect(result.dateToken?.kind).toBe("yesterday");
    expect(result.amountSatang).toBe(6000);
    expect(result.predictedCategoryId).toBe(1);
    expect(result.note).toBe("เมื่อวาน กาแฟ");
  });

  it("AC2: `ค่ามื้อเมื่อวาน 50` → วันเมื่อวาน และโน้ตคง `ค่ามื้อเมื่อวาน` ครบ (match กลางคำ)", () => {
    const result = parseQuickEntry("ค่ามื้อเมื่อวาน 50", KEYWORDS, THU);
    expect(result.dateToken?.date).toBe("2026-12-02");
    expect(result.note).toBe("ค่ามื้อเมื่อวาน");
    expect(result.amountSatang).toBe(5000);
  });

  it("เมื่อวานตามกรุงเทพฯ ไม่ใช่ UTC — UTC คืนก่อนเที่ยงคืนกรุงเทพฯ ก็ย้อนถูกวัน", () => {
    // 2026-12-03 17:00 UTC = 2026-12-04 00:00 น. กรุงเทพฯ (ศุกร์) → เมื่อวาน = 2026-12-03
    const result = parseQuickEntry("เมื่อวาน 60 กาแฟ", KEYWORDS, new Date("2026-12-03T17:00:00Z"));
    expect(result.dateToken?.date).toBe("2026-12-03");
  });
});

describe("parser: token ชื่อวัน (AC3 — อดีตเสมอ)", () => {
  it("วันนี้พฤหัส พิมพ์ `พุธ` → พุธเมื่อวาน (2026-12-02) ไม่ใช่วันนี้", () => {
    expect(parseQuickEntry("พุธ 40 หมูกรอบ", KEYWORDS, THU).dateToken?.date).toBe("2026-12-02");
  });

  it("วันนี้พุธ พิมพ์ `พุธ` → พุธสัปดาห์ก่อน (7 วันก่อน) ไม่ใช่วันนี้", () => {
    expect(parseQuickEntry("พุธ 40 หมูกรอบ", KEYWORDS, WED).dateToken?.date).toBe("2026-12-02");
  });

  it("ชื่อเต็ม `จันทร์` → จันทร์ล่าสุดที่ผ่านมาแล้ว", () => {
    // วันนี้พฤหัส 2026-12-03 → จันทร์ล่าสุด = 2026-11-30
    expect(parseQuickEntry("จันทร์ 60 กาแฟ", KEYWORDS, THU).dateToken?.date).toBe("2026-11-30");
  });

  it("AC4: รูปย่อครบชุด standalone → วันล่าสุดของชื่อวันนั้นถูกต้อง", () => {
    // วันนี้พฤหัส 2026-12-03
    const cases: [string, string][] = [
      ["จ", "2026-11-30"],
      ["อ", "2026-12-01"],
      ["พ", "2026-12-02"],
      ["พฤ", "2026-11-26"],
      ["พฤหัส", "2026-11-26"],
      ["ศ", "2026-11-27"],
      ["ส", "2026-11-28"],
      ["อา", "2026-11-29"],
    ];
    for (const [word, expected] of cases) {
      expect(parseQuickEntry(`${word} 30 กาแฟ`, KEYWORDS, THU).dateToken?.date).toBe(expected);
    }
  });

  it("ตรงวันนี้เลื่อนไป 7 วันก่อนทุกรูป (วันนี้พุธ พิมพ์ `พ` → พุธสัปดาห์ก่อน)", () => {
    expect(parseQuickEntry("พ 40 หมูกรอบ", KEYWORDS, WED).dateToken?.date).toBe("2026-12-02");
  });
});

describe("parser: standalone matching ของชื่อวัน (AC4)", () => {
  it("`อาหาร 30` ไม่โดนตีเป็นวันอาทิตย์", () => {
    const result = parseQuickEntry("อาหาร 30", KEYWORDS, THU);
    expect(result.dateToken).toBeNull();
    expect(result.amountSatang).toBe(3000);
    expect(result.note).toBe("อาหาร");
  });

  it("`จันทร์แดง 30` ไม่โดนตีเป็นวันจันทร์ (คำเต็มก็ standalone เหมือนกัน)", () => {
    expect(parseQuickEntry("จันทร์แดง 30", KEYWORDS, THU).dateToken).toBeNull();
  });

  it("`วันพุธ 40` ไม่โดน (พุธไม่ต้นบรรทัด/ไม่คั่นช่องว่าง)", () => {
    expect(parseQuickEntry("วันพุธ 40", KEYWORDS, THU).dateToken).toBeNull();
  });

  it("รูปย่อโดดต้นบรรทัด/กลางบรรทัด/จบบรรทัด โดนทั้งหมด", () => {
    expect(parseQuickEntry("อา 30", KEYWORDS, THU).dateToken?.token).toBe("อา");
    expect(parseQuickEntry("30 อา กาแฟ", KEYWORDS, THU).dateToken?.token).toBe("อา");
    expect(parseQuickEntry("30 กาแฟ อา", KEYWORDS, THU).dateToken?.token).toBe("อา");
  });
});

describe("parser: token วันกับกติกาเดิม (AC5/AC6/AC8/AC9)", () => {
  it("AC5: ตัวเลขแรกยังเป็นจำนวนเงินเสมอ แม้มี token วัน", () => {
    const result = parseQuickEntry("เมื่อวาน 100 กาแฟ ร้านส่วนหน้า ตช.7", KEYWORDS, THU);
    expect(result.amountSatang).toBe(10000);
    expect(result.dateToken?.date).toBe("2026-12-02");
    expect(result.note).toBe("เมื่อวาน กาแฟ ร้านส่วนหน้า ตช.7");
  });

  it("AC6: token หลายตัว — ตัวแรกในบรรทัดชนะ ตัวที่เหลือเป็นโน้ตธรรมดา", () => {
    const result = parseQuickEntry("เมื่อวาน จ 60 กาแฟ", KEYWORDS, THU);
    expect(result.dateToken?.kind).toBe("yesterday");
    expect(result.dateToken?.date).toBe("2026-12-02");
    expect(result.note).toBe("เมื่อวาน จ กาแฟ");
  });

  it("AC6: ตัวแรกในบรรทัดชนะแบบชื่อวัน — `ส เมื่อวาน 60` → เสาร์", () => {
    const result = parseQuickEntry("ส เมื่อวาน 60", KEYWORDS, THU);
    expect(result.dateToken?.kind).toBe("weekday");
    expect(result.dateToken?.date).toBe("2026-11-28");
    expect(result.note).toBe("ส เมื่อวาน");
  });

  it("AC6: index เท่ากันคำยาวชนะ (`พฤหัสบดี` ไม่ตีเป็น `พฤ`)", () => {
    const result = parseQuickEntry("พฤหัสบดี 30", KEYWORDS, THU);
    expect(result.dateToken?.token).toBe("พฤหัสบดี");
    expect(result.dateToken?.date).toBe("2026-11-26");
  });

  it("AC8: ไม่มี token → dateToken null (วันนี้ตามเดิม)", () => {
    expect(parseQuickEntry("60 กาแฟ", KEYWORDS, THU).dateToken).toBeNull();
    expect(parseQuickEntry("อาหาร 30", KEYWORDS, THU).dateToken).toBeNull();
  });

  it("AC9: ไม่มีจำนวนเงิน → amountSatang null แม้บรรทัดมี token วัน", () => {
    const result = parseQuickEntry("เมื่อวาน กาแฟ", KEYWORDS, THU);
    expect(result.amountSatang).toBeNull();
    expect(result.amountText).toBeNull();
    expect(result.note).toBe("เมื่อวาน กาแฟ");
    expect(result.dateToken?.date).toBe("2026-12-02");
  });
});

describe("parser: keyword learning เทียบเท่ากับโน้ตไม่มี token (AC7)", () => {
  it("โน้ตมี token → ทายหมวดจากคำเรียนในโน้ตได้เหมือนโน้ตไม่มี token", () => {
    // โน้ตเดียวกัน ต่างแค่คำเมื่อวานติดท้าย — ทายเท่ากัน
    expect(parseQuickEntry("60 กาแฟ", KEYWORDS, THU).predictedCategoryId).toBe(1);
    expect(parseQuickEntry("60 กาแฟเมื่อวาน", KEYWORDS, THU).predictedCategoryId).toBe(1);
    expect(parseQuickEntry("60 ค่าไฟวันพุธ", KEYWORDS, THU).predictedCategoryId).toBe(3);
  });

  it("โน้ตเป็นคำเรียนที่มี `เมื่อวาน` ฝังอยู่ก็ยัง match (substring บนโน้ตไม่เปลี่ยน)", () => {
    const learned: KeywordMapping[] = [
      { keyword: "ค่ามื้อเมื่อวาน", category_id: 1, updated_at: "2026-11-01T00:00:00Z" },
    ];
    const result = parseQuickEntry("ค่ามื้อเมื่อวาน 50", learned, THU);
    expect(result.matchedKeywords).toContain("ค่ามื้อเมื่อวาน");
    expect(result.predictedCategoryId).toBe(1);
    expect(parseQuickEntry("50 ค่ามื้อ", learned).predictedCategoryId).toBeNull();
  });
});
