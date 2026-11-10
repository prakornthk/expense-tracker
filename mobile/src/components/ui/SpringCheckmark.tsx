import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { useReducedMotion } from "react-native-reanimated";

import { useAuroraTheme } from "@/theme/ThemeProvider";
import { auroraSurfaceText } from "@/theme/palette";

interface SpringCheckmarkProps {
  /** true เมื่อเพิ่งเซฟสำเร็จ — component ย่อ/ขยายด้วย spring ตามการเปลี่ยนค่า */
  visible: boolean;
  size?: number;
}

/**
 * เช็คมาร์ค spring หลังเซฟจดด่วนสำเร็จ (AC4.2)
 * Reduce Motion → แสดง/หายแบบ fade ไร้ spring (AC4.5 — haptic ยังทำงานจากฝั่ง caller)
 */
export function SpringCheckmark({ visible, size = 28 }: SpringCheckmarkProps) {
  const { palette } = useAuroraTheme();
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(0);
  const opacity = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      if (reduceMotion) {
        scale.value = 1;
        opacity.value = withTiming(1, { duration: 150 });
      } else {
        scale.value = withSpring(1, { damping: 9, stiffness: 220, mass: 0.7 });
        opacity.value = withTiming(1, { duration: 80 });
      }
    } else {
      scale.value = 0;
      opacity.value = withTiming(0, { duration: reduceMotion ? 100 : 200 });
    }
  }, [visible, reduceMotion, scale, opacity]);

  const style = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  return (
    <Animated.View style={[style, { width: size, height: size }]}>
      <View
        style={[
          styles.circle,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: palette.income,
          },
        ]}
      >
        <View
          style={[
            styles.checkShort,
            {
              borderBottomColor: auroraSurfaceText.text,
              borderWidth: size * 0.11,
              width: size * 0.34,
              transform: [{ rotate: "45deg" }],
            },
          ]}
        />
        <View
          style={[
            styles.checkLong,
            {
              borderBottomColor: auroraSurfaceText.text,
              borderWidth: size * 0.11,
              width: size * 0.56,
              transform: [{ rotate: "-45deg" }],
            },
          ]}
        />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  circle: {
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
  },
  checkShort: {
    borderBottomWidth: 2,
    height: 2,
    marginLeft: -4,
  },
  checkLong: {
    borderBottomWidth: 2,
    height: 2,
    marginTop: 8,
    marginLeft: -2,
  },
});
