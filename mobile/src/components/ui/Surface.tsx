import type { ReactNode } from "react";
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { useAppTheme } from "@/theme/ThemeProvider";
import { radius } from "@/theme/palette";

interface SurfaceProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** กดได้ — ใส่ onPress เพื่อเป็น Pressable */
  onPress?: () => void;
  disabled?: boolean;
  /** E1 — องค์ประกอบโดด (hero/ปุ่มหลัก) เงานุ่มสั้น; ไม่ใส่ = E0 การ์ดแบน + hairline */
  elevated?: boolean;
  /** label สำหรับ screen reader เมื่อกดได้ */
  accessibilityLabel?: string;
}

/**
 * การ์ดพื้นฐานของภาษาดีไซน์ใหม่ (แทน AuroraSurface) — E0 แบน + hairline, E1 เงานุ่ม
 * dark ไม่มีเงา (border ทำหน้าที่แทน) ตาม token
 */
export function Surface({ children, style, onPress, disabled, elevated = false, accessibilityLabel }: SurfaceProps) {
  const { palette } = useAppTheme();
  const shadow = elevated && palette.shadowColor
    ? {
        shadowColor: palette.shadowColor,
        shadowOpacity: 0.05,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 4 },
        elevation: 1,
      }
    : null;

  const base: ViewStyle = {
    borderRadius: radius.card,
    backgroundColor: palette.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: palette.border,
  };

  if (!onPress) {
    return (
      <View style={[base, shadow, style]}>{children}</View>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [base, shadow, style, pressed && !disabled ? styles.pressed : null]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.85,
  },
});
