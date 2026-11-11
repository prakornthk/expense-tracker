import { useEffect, useState } from "react";
import { Image, useColorScheme } from "react-native";
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { useFonts } from "expo-font";
import Animated, { useAnimatedStyle, useSharedValue, withTiming, useReducedMotion } from "react-native-reanimated";

import { AppThemeProvider, useAppTheme } from "@/theme/ThemeProvider";
import { paletteDark, paletteLight } from "@/theme/palette";
import { fontFamilies } from "@/theme/typography";
import { hasSeenOnboarding } from "@/lib/onboarding-seen";

// คง native splash ไว้จนแอปพร้อม — ไม่มีจอขาว/เทาเดา
SplashScreen.preventAutoHideAsync().catch(() => {});

const fontSources = {
  [fontFamilies.regular]: require("../../assets/fonts/IBMPlexSansThai-Regular.ttf"),
  [fontFamilies.medium]: require("../../assets/fonts/IBMPlexSansThai-Medium.ttf"),
  [fontFamilies.semibold]: require("../../assets/fonts/IBMPlexSansThai-SemiBold.ttf"),
  [fontFamilies.bold]: require("../../assets/fonts/IBMPlexSansThai-Bold.ttf"),
};

/**
 * Root layout — ภาษาดีไซน์ใหม่ (ตัวแปร B bright + emerald, light-first ตาม ATLA-639)
 * IBM Plex Sans Thai bundle ในแอป + splash fade-out + gate onboarding ครั้งแรก
 */
export default function Layout() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const palette = isDark ? paletteDark : paletteLight;
  const [fontsLoaded] = useFonts(fontSources);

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

  if (!fontsLoaded) return null;

  return (
    <ThemeProvider value={routerTheme}>
      <AppThemeProvider>
        <StatusBar style={isDark ? "light" : "dark"} />
        <SplashController onboardingChecked={onboardingChecked} />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="list" />
          <Stack.Screen name="data" />
          <Stack.Screen name="onboarding" />
        </Stack>
      </AppThemeProvider>
    </ThemeProvider>
  );
}

/**
 * ซ่อน native splash เมื่อ root พร้อม — overlay สีพื้นเดียวกับจอ (ไม่มีภาพ gradient Aurora แล้ว)
 * Reduce Motion → ซ่อนทันทีไม่ fade
 */
function SplashController({ onboardingChecked }: { onboardingChecked: boolean }) {
  const { mode, palette } = useAppTheme();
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
      style={[
        {
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: palette.background,
        },
        style,
      ]}
    >
      {/* ภาพเดียวกับ native splash (ไอคอน geometric ตัวแปร B) — fade ออกพร้อมกันไม่กระพริบ */}
      <Image
        source={
          mode === "dark"
            ? require("../../assets/images/splash-icon-dark.png")
            : require("../../assets/images/splash-icon-light.png")
        }
        style={{ width: 160, height: 160, position: "absolute", alignSelf: "center", top: "42%" }}
        resizeMode="contain"
      />
    </Animated.View>
  );
}
