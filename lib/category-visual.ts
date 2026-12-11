/**
 * ไอคอน + สีประจำหมวด (ตามภาษา W2 — Lucide เท่านั้น ห้ามอิโมจิ)
 * tint ทุกคู่เป็นชุดตายตัว (bg จาง / text ชัด) ทั้ง light/dark
 */
import {
  Briefcase,
  CircleDashed,
  Coffee,
  Gamepad2,
  HeartPulse,
  ReceiptText,
  ShoppingBag,
  TrendingUp,
  TrainFront,
  Tags,
  type LucideIcon,
} from "lucide-react";

export interface CategoryVisual {
  icon: LucideIcon;
  /** class ของวงกลมไอคอน — bg จาง + สีไอคอน */
  chipClass: string;
  /** class ของ pill ชื่อหมวดในรายการ */
  pillClass: string;
  /** class fill ของแท่งกราฟ SVG — ตระกูลสีเดียวกับ pill (ล้วน -700 / dark -400 ผ่าน contrast) */
  fillClass: string;
}

const VISUALS: Record<string, CategoryVisual> = {
  "อาหาร/เครื่องดื่ม": {
    icon: Coffee,
    chipClass: "bg-orange-100 text-orange-600 dark:bg-orange-500/15 dark:text-orange-400",
    pillClass: "bg-orange-100 text-orange-700 dark:bg-orange-500/15 dark:text-orange-400",
    fillClass: "fill-orange-700 dark:fill-orange-400",
  },
  เดินทาง: {
    icon: TrainFront,
    chipClass: "bg-blue-100 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400",
    pillClass: "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-400",
    fillClass: "fill-blue-700 dark:fill-blue-400",
  },
  "บิล/ค่าสาธารณูปโภค": {
    icon: ReceiptText,
    chipClass: "bg-teal-100 text-teal-600 dark:bg-teal-500/15 dark:text-teal-400",
    pillClass: "bg-teal-100 text-teal-700 dark:bg-teal-500/15 dark:text-teal-400",
    fillClass: "fill-teal-700 dark:fill-teal-400",
  },
  ช้อปปิ้ง: {
    icon: ShoppingBag,
    chipClass: "bg-pink-100 text-pink-600 dark:bg-pink-500/15 dark:text-pink-400",
    pillClass: "bg-pink-100 text-pink-700 dark:bg-pink-500/15 dark:text-pink-400",
    fillClass: "fill-pink-700 dark:fill-pink-400",
  },
  สุขภาพ: {
    icon: HeartPulse,
    chipClass: "bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400",
    pillClass: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400",
    fillClass: "fill-rose-700 dark:fill-rose-400",
  },
  บันเทิง: {
    icon: Gamepad2,
    chipClass: "bg-violet-100 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400",
    pillClass: "bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-400",
    fillClass: "fill-violet-700 dark:fill-violet-400",
  },
  ลงทุน: {
    icon: TrendingUp,
    chipClass: "bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400",
    pillClass: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400",
    fillClass: "fill-amber-700 dark:fill-amber-400",
  },
  อื่นๆ: {
    icon: Tags,
    chipClass: "bg-slate-100 text-slate-600 dark:bg-slate-500/15 dark:text-slate-400",
    pillClass: "bg-slate-100 text-slate-700 dark:bg-slate-500/15 dark:text-slate-400",
    fillClass: "fill-slate-700 dark:fill-slate-400",
  },
};

const FALLBACK: CategoryVisual = {
  icon: CircleDashed,
  chipClass: "bg-slate-100 text-slate-500 dark:bg-slate-500/15 dark:text-slate-400",
  pillClass: "bg-slate-100 text-slate-600 dark:bg-slate-500/15 dark:text-slate-400",
  fillClass: "fill-slate-600 dark:fill-slate-400",
};

export const INCOME_VISUAL: CategoryVisual = {
  icon: Briefcase,
  chipClass: "bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400",
  pillClass: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400",
  fillClass: "fill-emerald-700 dark:fill-emerald-400",
};

export function categoryVisual(name: string | null, type?: string): CategoryVisual {
  if (type === "income") return INCOME_VISUAL;
  if (name && VISUALS[name]) return VISUALS[name];
  return FALLBACK;
}

/** fill class ของแท่งกราฟต่อหมวด (ไม่มีหมวด = slate fallback) */
export function categoryFillClass(name: string | null): string {
  return categoryVisual(name).fillClass;
}
