import { useEffect, useMemo } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  useReducedMotion,
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";

import { useAppTheme } from "@/theme/ThemeProvider";
import { radius, type Palette } from "@/theme/palette";

interface SkeletonProps {
  width?: number | `${number}%`;
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * กระดูกโครงร่าง shimmer — ห้าม spinner เต็มจอ (ฐาน AC สถานะโหลด ATLA-639)
 * Reduce Motion → ไม่วิ่ง shimmer เป็นบล็อกนิ่ง
 */
export function Skeleton({ width = "100%", height = 16, radius = 8, style }: SkeletonProps) {
  const { palette } = useAppTheme();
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

  const baseColor = palette.secondary;
  const highlightColors = useMemo(
    () => ["transparent", palette.shimmerHighlight, "transparent"] as const,
    [palette.shimmerHighlight],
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
 * Skeleton ของจอจดด่วน — โครงตามจอ redesign ใหม่
 */
export function QuickEntrySkeleton() {
  const { palette } = useAppTheme();
  const styles = makeStyles(palette);
  return (
    <View style={styles.screen} accessibilityLabel="กำลังโหลดจอจดด่วน">
      <View style={styles.header}>
        <Skeleton width={90} height={28} radius={8} />
        <Skeleton width={40} height={40} radius={20} />
      </View>
      <View style={styles.center}>
        <Skeleton width={220} height={56} radius={radius.card} />
        <View style={styles.subRow}>
          <Skeleton width={72} height={40} radius={radius.inner} />
          <Skeleton width={72} height={40} radius={radius.inner} />
          <Skeleton width={72} height={40} radius={radius.inner} />
        </View>
      </View>
      <Skeleton width="100%" height={64} radius={radius.field} />
      <Skeleton width="100%" height={52} radius={radius.pill} style={{ marginTop: "auto", marginBottom: 16 }} />
    </View>
  );
}

const makeStyles = (palette: Palette) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      gap: 16,
      paddingHorizontal: 16,
      paddingTop: 24,
      backgroundColor: palette.background,
    },
    header: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    center: {
      alignItems: "center",
      gap: 16,
    },
    subRow: {
      flexDirection: "row",
      gap: 12,
    },
    footer: {
      marginTop: "auto",
      paddingBottom: 16,
    },
  });
