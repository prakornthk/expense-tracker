/**
 * Typography — IBM Plex Sans Thai (bundle ในแอป ไม่โหลด CDN — local-first)
 * type scale ตายตัว 5 ระดับ + hero (ฐาน AC งานช่าง ATLA-639) — ปรับ scale ต้องทำที่เดียวนี้ทุกจอ
 * จำนวนเงิน THB ทุกที่ใช้ tabular-nums (fontVariant)
 */

export const fontFamilies = {
  regular: "IBMPlexSansThai-Regular",
  medium: "IBMPlexSansThai-Medium",
  semibold: "IBMPlexSansThai-SemiBold",
  bold: "IBMPlexSansThai-Bold",
} as const;

export const typography = {
  /** จอ title */
  display: { fontSize: 28, lineHeight: 36, fontFamily: fontFamilies.bold },
  /** ตัวเลขฮีโร่ 40px หนา 700 — พระเอกของจอ (฿ จางกว่าตัวเลข ที่ markup แยก) */
  hero: { fontSize: 40, lineHeight: 48, fontFamily: fontFamilies.bold },
  title: { fontSize: 20, lineHeight: 26, fontFamily: fontFamilies.semibold },
  body: { fontSize: 16, lineHeight: 24, fontFamily: fontFamilies.regular },
  bodySmall: { fontSize: 15, lineHeight: 22, fontFamily: fontFamilies.regular },
  caption: { fontSize: 12, lineHeight: 16, fontFamily: fontFamilies.regular },
  micro: { fontSize: 11, lineHeight: 14, fontFamily: fontFamilies.regular },
} as const;

export const tabularNums = { fontVariant: ["tabular-nums"] as const };
