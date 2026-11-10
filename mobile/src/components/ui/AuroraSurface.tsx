import type { ReactNode } from "react";
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import { useAuroraTheme } from "@/theme/ThemeProvider";

interface AuroraSurfaceProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** กดได้ (ปุ่มหลัก/FAB) — ใส่ onPress เพื่อเป็น Pressable */
  onPress?: () => void;
  disabled?: boolean;
}

/**
 * พื้นไล่สี Aurora 135° 4 stops (AC1.2) — ใช้บน hero/ปุ่มหลัก/FAB
 * สี light/dark ตาม `.aurora-surface` ของเว็บ ตัวอักษรบนพื้นใช้ auroraSurfaceText
 * gradient เป็นพื้นหลัง absolute-fill — children จัด layout บน container ปกติ
 */
export function AuroraSurface({ children, style, onPress, disabled }: AuroraSurfaceProps) {
  const { gradient } = useAuroraTheme();

  if (!onPress) {
    return (
      <View style={[styles.surface, style]}>
        <LinearGradient
          colors={gradient.colors}
          locations={gradient.locations}
          start={gradient.start}
          end={gradient.end}
          style={StyleSheet.absoluteFill}
        />
        {children}
      </View>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.surface, style, pressed && !disabled ? styles.pressed : null]}
    >
      <LinearGradient
        colors={gradient.colors}
        locations={gradient.locations}
        start={gradient.start}
        end={gradient.end}
        style={StyleSheet.absoluteFill}
      />
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  surface: {
    overflow: "hidden",
  },
  pressed: {
    opacity: 0.85,
  },
});
