import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { useReducedMotion } from "react-native-reanimated";

import { useAuroraTheme } from "@/theme/ThemeProvider";

export type OfflineBannerStatus = "offline" | "syncing" | null;

interface OfflineBannerProps {
  /**
   * สถานะจาก use-sync-queue ของ ATLA-619 — แสดงผลอย่างเดียว (AC5.3)
   * ห้ามเรียก/แก้ logic คิวจาก component นี้ทุกกรณี
   */
  status: OfflineBannerStatus;
  style?: StyleProp<ViewStyle>;
}

/**
 * แถบสถานะ offline / กำลัง sync บนจอหลัก (AC5.3) — อ่านอย่างเดียวจาก props
 */
export function OfflineBanner({ status, style }: OfflineBannerProps) {
  const { palette } = useAuroraTheme();
  const reduceMotion = useReducedMotion();

  if (status === null) return null;

  const isOffline = status === "offline";
  const label = isOffline ? "ออฟไลน์ — จดได้ปกติ จะ sync เมื่อกลับออนไลน์" : "กำลัง sync รายการ…";
  const backgroundColor = isOffline ? palette.destructive : palette.primary;
  const textColor = isOffline ? palette.cardForeground : palette.primaryForeground;

  if (reduceMotion) {
    return (
      <View style={[styles.banner, { backgroundColor }, style]} accessibilityLiveRegion="polite">
        <Text style={[styles.text, { color: textColor }]}>{label}</Text>
      </View>
    );
  }

  return (
    <Animated.View
      entering={FadeIn.duration(200)}
      exiting={FadeOut.duration(200)}
      style={[styles.banner, { backgroundColor }, style]}
      accessibilityLiveRegion="polite"
    >
      <Text style={[styles.text, { color: textColor }]}>{label}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  banner: {
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginHorizontal: 20,
  },
  text: {
    fontSize: 13,
    fontWeight: "500",
    textAlign: "center",
  },
});
