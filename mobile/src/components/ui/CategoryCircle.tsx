import { View, type StyleProp, type ViewStyle } from "react-native";
import {
  BusFront,
  Briefcase,
  Package,
  ReceiptText,
  ShoppingBag,
  Utensils,
  type LucideIcon,
} from "lucide-react-native";

import { categoryVisuals, type CategoryVisual } from "@/theme/palette";
import { useAppTheme } from "@/theme/ThemeProvider";
import type { TransactionType } from "@/lib/types";

interface CategoryVisualInfo {
  visual: CategoryVisual;
  Icon: LucideIcon;
}

const KEYWORD_RULES: { keywords: string[]; key: keyof typeof categoryVisuals }[] = [
  { keywords: ["อาหาร", "กาแฟ", "ข้าว", "กิน", "เครื่องดื่ม", "ชา", "น้ำ", "ขนม", "อิ่ม"], key: "food" },
  { keywords: ["เดินทาง", "รถ", "bts", "มอเตอร์ไซค์", "น้ำมัน", "แท็กซี่", "เที่ยว", "ขนส่ง", "ไปรษณีย์"], key: "transport" },
  { keywords: ["ช้อป", "ซื้อ", "shopping", "เสื้อ", "รองเท้า"], key: "shopping" },
  { keywords: ["บิล", "ค่าไฟ", "ค่าน้ำ", "เน็ต", "โทร", "ค่าเช่า", "electric"], key: "bills" },
];

const ICONS: Record<keyof typeof categoryVisuals, LucideIcon> = {
  food: Utensils,
  transport: BusFront,
  shopping: ShoppingBag,
  bills: ReceiptText,
  income: Briefcase,
  other: Package,
};

/**
 * หมวด → วงกลมพาสเทล + ไอคอน Lucide (ห้ามอิโมจิ — มติ ATLA-639)
 * จับคู่จากชื่อหมวด/โน้ต ถ้าไม่ตรงใช้ income/other ตามประเภทรายการ
 */
export function resolveCategoryVisual(name: string | null, type: TransactionType): CategoryVisualInfo {
  const haystack = (name ?? "").toLowerCase();
  if (haystack) {
    for (const rule of KEYWORD_RULES) {
      if (rule.keywords.some((keyword) => haystack.includes(keyword))) {
        return { visual: categoryVisuals[rule.key], Icon: ICONS[rule.key] };
      }
    }
  }
  if (type === "income") {
    return { visual: categoryVisuals.income, Icon: ICONS.income };
  }
  return { visual: categoryVisuals.other, Icon: ICONS.other };
}

interface CategoryCircleProps {
  name: string | null;
  type: TransactionType;
  size?: number;
  iconSize?: number;
  style?: StyleProp<ViewStyle>;
}

/** วงกลมพื้นพาสเทล + ไอคอนหมวด (stroke 1.75 ตาม fine details) */
export function CategoryCircle({ name, type, size = 36, iconSize = 18, style }: CategoryCircleProps) {
  const { mode } = useAppTheme();
  const { visual, Icon } = resolveCategoryVisual(name, type);
  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: visual.bg,
          alignItems: "center",
          justifyContent: "center",
        },
        style,
      ]}
    >
      <Icon size={iconSize} color={mode === "dark" ? visual.fgDark : visual.fg} strokeWidth={1.75} />
    </View>
  );
}
