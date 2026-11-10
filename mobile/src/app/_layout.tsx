import { useEffect, useState } from "react";
import { Image, View, useColorScheme } from "react-native";
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import Animated, { useAnimatedStyle, useSharedValue, withTiming, useReducedMotion } from "react-native-reanimated";

import { AuroraThemeProvider, useAuroraTheme } from "@/theme/ThemeProvider";
import { auroraDark, auroraLight } from "@/theme/palette";
import { hasSeenOnboarding } from "@/lib/onboarding-seen";

// คง native splash (ไล่สี Aurora + ไอคอน) ไว้จนแอปพร้อม — ไม่มีจอขาว/เทาเดา (AC3.1)
SplashScreen.preventAutoHideAsync().catch(() => {});

/**
 * Root layout — Aurora theme (dark default ตาม system, AC1.3) + splash fade-out (AC3.2)
 * + gate onboarding ครั้งแรก (AC2.1 — seen flag ใน Keychain รอด uninstall ตาม AC2.2)
 */
export default function Layout() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme !== "light";
  const palette = isDark ? auroraDark : auroraLight;

  const routerTheme = {
    ...(isDark ? DarkTheme : DefaultTheme),
    colors: {
      ...(isDark ? DarkTheme : DefaultTheme).colors,
      background: palette.background,
      card: palette.card,
      primary: palette.primary,
      text: palette.foreground,
      border: palette.border,
      notification: (isDark ? DarkTheme : DefaultTheme).colors.notification,
    },
  };

  const [onboardingChecked, setOnboardingChecked] = useState(false);

  useEffect(() => {
    let cancelled = false;
    hasSeenOnboarding()
      .then((seen) => {
        if (cancelled) return;
        setOnboardingChecked(true);
        if (!seen) router.replace("/onboarding");
      })
      .catch(() => {
        // อ่าน Keychain ไม่สำเร็จ → ถือว่ายังไม่เคยเห็น ให้เจอ onboarding อีกรอบ (fail-safe)
        if (!cancelled) {
          setOnboardingChecked(true);
          router.replace("/onboarding");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <ThemeProvider value={routerTheme}>
      <AuroraThemeProvider>
        <StatusBar style={isDark ? "light" : "dark"} />
        <SplashController onboardingChecked={onboardingChecked} />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="login" />
          <Stack.Screen name="list" />
          <Stack.Screen name="onboarding" />
        </Stack>
      </AuroraThemeProvider>
    </ThemeProvider>
  );
}

/**
 * ซ่อน native splash เมื่อ root พร้อม — มี overlay ภาพเดียวกับ splash ค้างไว้แล้ว fade ออก
 * (SDK นี้ยังไม่มี native fade API — fade เกิดที่ overlay, AC3.2)
 * Reduce Motion → ซ่อนทันทีไม่ fade (AC4.5)
 */
function SplashController({ onboardingChecked }: { onboardingChecked: boolean }) {
  const { mode } = useAuroraTheme();
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(1);
  const [hideStarted, setHideStarted] = useState(false);
  const [faded, setFaded] = useState(false);

  useEffect(() => {
    if (!onboardingChecked || hideStarted) return;
    let cancelled = false;
    // รอ overlay วาดก่อนปิด native splash เพื่อไม่มีเฟรมขาวระหว่างสลับ
    const raf = requestAnimationFrame(() => {
      SplashScreen.hideAsync().catch(() => {});
      setHideStarted(true);
      if (reduceMotion) {
        opacity.value = 0;
        setFaded(true);
        return;
      }
      // รอเฟรมแรกของ overlay ติดจริง แล้วค่อย fade
      setTimeout(() => {
        if (cancelled) return;
        opacity.value = withTiming(0, { duration: 300 });
        setTimeout(() => {
          if (!cancelled) setFaded(true);
        }, 320);
      }, 60);
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [onboardingChecked, hideStarted, reduceMotion, opacity]);

  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));

  if (faded) return null;

  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }, style]}
    >
      <Image
        source={
          mode === "dark"
            ? require("../../assets/images/splash-bg-dark.png")
            : require("../../assets/images/splash-bg-light.png")
        }
        style={{ flex: 1, width: "100%", height: "100%" }}
        resizeMode="cover"
      />
    </Animated.View>
  );
}
