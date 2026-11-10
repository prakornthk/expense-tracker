import { useEffect, useMemo } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";

import { useAuroraTheme } from "@/theme/ThemeProvider";
import { useReducedMotion } from "react-native-reanimated";

interface SkeletonProps {
  width?: number | `${number}%`;
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * กระดูกโครงร่าง shimmer (AC3.3) — ใช้แทน ActivityIndicator เต็มจอ
 * Reduce Motion → ไม่วิ่ง shimmer เป็นบล็อกนิ่ง (AC4.5)
 */
export function Skeleton({ width = "100%", height = 16, radius = 8, style }: SkeletonProps) {
  const { palette } = useAuroraTheme();
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) {
      progress.value = 0;
      return;
    }
    progress.value = withRepeat(
      withTiming(1, { duration: 1200, easing: Easing.linear }),
      -1,
      false,
    );
    return () => {
      progress.value = 0;
    };
  }, [progress, reduceMotion]);

  const shimmerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: progress.value * 320 - 80 }],
  }));

  const baseColor = palette.muted;
  const highlightColors = useMemo(
    () => ["transparent", "rgba(255, 255, 255, 0.55)", "transparent"] as const,
    [],
  );

  return (
    <View
      style={[
        {
          width,
          height,
          borderRadius: radius,
          backgroundColor: baseColor,
          overflow: "hidden",
        },
        style,
      ]}
      accessibilityRole="progressbar"
      accessibilityLabel="กำลังโหลดข้อมูล"
    >
      {!reduceMotion ? (
        <Animated.View style={[StyleSheet.absoluteFill, shimmerStyle]}>
          <LinearGradient
            colors={highlightColors}
            style={StyleSheet.absoluteFill}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
          />
        </Animated.View>
      ) : null}
    </View>
  );
}

/**
 * Skeleton ของจอจดด่วน (AC3.3) — ใช้แทน ActivityIndicator ช่วง checking session ใน index.tsx
 */
export function QuickEntrySkeleton() {
  const { palette } = useAuroraTheme();
  return (
    <View style={styles.screen} accessibilityLabel="กำลังโหลดจอจดด่วน">
      <View style={styles.header}>
        <Skeleton width={90} height={24} radius={8} />
        <Skeleton width={70} height={16} radius={8} />
      </View>
      <View style={styles.typeRow}>
        <Skeleton width={72} height={36} radius={10} />
        <Skeleton width={72} height={36} radius={10} />
      </View>
      <Skeleton width="100%" height={56} radius={14} />
      <Skeleton width="100%" height={180} radius={16} style={{ marginTop: 4 }} />
      <View style={styles.footer}>
        <Skeleton width="100%" height={52} radius={14} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    gap: 16,
    paddingHorizontal: 20,
    paddingTop: 24,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  typeRow: {
    flexDirection: "row",
    gap: 8,
  },
  footer: {
    marginTop: "auto",
    paddingBottom: 16,
  },
});
