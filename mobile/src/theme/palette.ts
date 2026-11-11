/**
 * Design token ตัวแปร B — bright + emerald (light-first) — ATLA-639/ATLA-640
 * ค่า hex อ้างอิงทางการจากตารางที่เจ้าของเลือก (Mika ส่งบน ATLA-639) — แก้ค่าต้องอ้างมติใหม่
 * ตรวจค่าตายตัวด้วย palette.test.ts
 */

export type ThemeMode = "light" | "dark";

export interface CategoryVisual {
  /** พื้นวงกลมพาสเทลของหมวด (คงที่ทั้ง light/dark ตามมติ) */
  bg: string;
  /** สีไอคอน/ตัวอักษรบนพื้นนั้น (light) */
  fg: string;
  /** สีไอคอน/ตัวอักษรเวอร์ชัน dark — สว่างขึ้น 1 สเต็ปเพื่อ contrast บนพื้นเข้ม */
  fgDark: string;
}

export interface Palette {
  background: string;
  card: string;
  cardForeground: string;
  border: string;
  foreground: string;
  mutedForeground: string;
  /** accent emerald — ปุ่มหลัก/ตัวเลขรายรับ */
  primary: string;
  /** สีตัวอักษรบนพื้น accent */
  primaryForeground: string;
  /** พื้น accent จาง — badge/pill หมวด */
  accentSoft: string;
  income: string;
  /** ตัวเลขรายจ่าย — โทนกลาง (ตัวเลขเป็นพระเอก ไม่ใช้แดง) ตามหน้า tunnel ที่อนุมัติ */
  expense: string;
  destructive: string;
  /** focus ring = accent ทึบ 28% (light) / 38% (dark) */
  ring: string;
  /** พื้น segment ไม่ active / chip / skeleton */
  secondary: string;
  /** เงาการ์ด E1 — dark ไม่ใช้เงา (เส้น border ทำหน้าที่แทน) */
  shadowColor: string | null;
  /** เงาการ์ด E1 สองเลเยอร์ตามมติ: `0 1px 2px` + `0 4px 16px` @5% — dark ไม่มีเงา */
  cardShadow: string | null;
  /** highlight ของ skeleton shimmer */
  shimmerHighlight: string;
  /** สีตัวอักษรบนพื้น accent (ชื่อเดิมที่ component อ้างถึง) */
  onAccent: string;
}

export const paletteLight: Palette = {
  background: "#f5f6f5",
  card: "#ffffff",
  cardForeground: "#111827",
  border: "#e4e7e5",
  foreground: "#111827",
  mutedForeground: "#6b7280",
  primary: "#059669",
  primaryForeground: "#ffffff",
  accentSoft: "#d1fae5",
  income: "#059669",
  expense: "#111827",
  destructive: "#dc2626",
  ring: "rgba(5, 150, 105, 0.28)",
  secondary: "#eceeef",
  shadowColor: "#111827",
  cardShadow: "0 1px 2px 0 rgba(17, 24, 39, 0.05), 0 4px 16px 0 rgba(17, 24, 39, 0.05)",
  shimmerHighlight: "rgba(255, 255, 255, 0.55)",
  onAccent: "#ffffff",
};

export const paletteDark: Palette = {
  background: "#09090b",
  card: "#18181b",
  cardForeground: "#f4f4f5",
  border: "#27272a",
  foreground: "#f4f4f5",
  mutedForeground: "#a1a1aa",
  primary: "#34d399",
  primaryForeground: "#022c22",
  accentSoft: "rgba(52, 211, 153, 0.14)",
  income: "#34d399",
  expense: "#f4f4f5",
  destructive: "#f87171",
  ring: "rgba(52, 211, 153, 0.38)",
  secondary: "#232326",
  shadowColor: null,
  cardShadow: null,
  shimmerHighlight: "rgba(255, 255, 255, 0.07)",
  onAccent: "#022c22",
};

export function getPalette(mode: ThemeMode): Palette {
  return mode === "dark" ? paletteDark : paletteLight;
}

/** วงกลมพาสเทลหมวด — พื้นคงที่ทั้ง light/dark ตามมติ (ATLA-639); fgDark สว่างขึ้นสำหรับ dark */
export const categoryVisuals = {
  food: { bg: "rgba(234, 88, 12, 0.14)", fg: "#ea580c", fgDark: "#fb923c" },
  transport: { bg: "rgba(37, 99, 235, 0.13)", fg: "#2563eb", fgDark: "#60a5fa" },
  shopping: { bg: "rgba(147, 51, 234, 0.12)", fg: "#9333ea", fgDark: "#c084fc" },
  bills: { bg: "rgba(13, 148, 136, 0.14)", fg: "#0d9488", fgDark: "#2dd4bf" },
  income: { bg: "rgba(22, 163, 74, 0.14)", fg: "#16a34a", fgDark: "#4ade80" },
  other: { bg: "rgba(107, 114, 128, 0.12)", fg: "#6b7280", fgDark: "#a1a1aa" },
} satisfies Record<string, CategoryVisual>;

/** มุมโค้ง scale ตายตัวทั้งโปรเจกต์ (ฐาน AC งานช่าง ATLA-639) */
export const radius = {
  card: 18,
  field: 14,
  inner: 10,
  pill: 999,
} as const;

/** spacing กริด 4pt — gutter 16 / section gap 16 / ใน card 12-16 / label-ค่า 4 / แถวลิสต์ 12 */
export const spacing = {
  gutter: 16,
  section: 16,
  cardInner: 14,
  labelGap: 4,
  row: 12,
  /** พื้นที่ท้าย scroll ให้เนื้อหาไม่ชนขอบล่าง — ค่าเดียวทุกจอ (ตาม AC4 ห้ามซ้ำ literal) */
  listEnd: 48,
} as const;
