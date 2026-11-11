import { useRef, useState } from "react";
import { router } from "expo-router";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";

import { AuroraSurface } from "@/components/ui/AuroraSurface";
import { auroraSurfaceText } from "@/theme/palette";
import { useAuroraTheme } from "@/theme/ThemeProvider";
import { markOnboardingSeen } from "@/lib/onboarding-seen";

/**
 * Onboarding ครั้งแรก (AC2.1) — 3 จอ ข้ามได้ทุกจอ จบที่จอจดด่วน (AC2.4)
 * สถานะ seen เก็บ Keychain ผ่าน expo-secure-store (AC2.2) — wiring เข้า flow เริ่มแอปอยู่ใน Wave B
 * (เช็ค hasSeenOnboarding() ก่อน router.replace("/onboarding") จาก _layout/index)
 */
const PAGES = [
  {
    emoji: "⚡️",
    title: "จดรายรับรายจ่าย จบบรรทัดเดียว",
    description: "พิมพ์ `60 กาแฟ` แล้วกด Enter — แอปแยกจำนวนและหมวดให้เอง เรียนรู้คำที่คุณใช้ประจำ",
  },
  {
    emoji: "📶",
    title: "ใช้ได้ทุกที่ ไม่ต้องมีเน็ต",
    description: "ข้อมูลเก็บในเครื่องของคุณ จดได้ทันทีตั้งแต่เปิดใช้ครั้งแรก ไม่ต้องมีบัญชี ไม่ต้องล็อกอิน",
  },
  {
    emoji: "💾",
    title: "สำรองและย้ายเครื่องได้",
    description: "ส่งออกข้อมูลเป็นไฟล์สำรอง นำเข้ากลับเครื่องใหม่ได้ทุกเมื่อ — อยู่ในหน้า ข้อมูล",
  },
] as const;

export default function OnboardingScreen() {
  const { palette } = useAuroraTheme();
  const { width: screenWidth } = useWindowDimensions();
  const [page, setPage] = useState(0);
  const scrollRef = useRef<ScrollViewInstance | null>(null);

  const finish = async () => {
    await markOnboardingSeen();
    router.replace("/");
  };

  const nextPage = () => {
    if (page >= PAGES.length - 1) {
      void finish();
      return;
    }
    scrollRef.current?.scrollTo({ x: (page + 1) * screenWidth, animated: true });
  };

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const width = event.nativeEvent.layoutMeasurement.width;
    setPage(Math.min(PAGES.length - 1, Math.round(event.nativeEvent.contentOffset.x / width)));
  };

  const isLast = page === PAGES.length - 1;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.background }]}>
      <StatusBar style="auto" />
      <View style={styles.skipRow}>
        <Pressable onPress={() => void finish()} hitSlop={12} accessibilityRole="button" accessibilityLabel="ข้าม">
          <Text style={[styles.skip, { color: palette.mutedForeground }]}>ข้าม</Text>
        </Pressable>
      </View>

      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onScroll}
        style={styles.pager}
      >
        {PAGES.map((item) => (
          <View key={item.title} style={[styles.page, { width: screenWidth }]}>
            <View style={[styles.emojiRing, { backgroundColor: palette.card }]}>
              <Text style={styles.emoji}>{item.emoji}</Text>
            </View>
            <Text style={[styles.title, { color: palette.foreground }]}>{item.title}</Text>
            <Text style={[styles.description, { color: palette.mutedForeground }]}>{item.description}</Text>
          </View>
        ))}
      </ScrollView>

      <View style={styles.footer}>
        <View style={styles.dots}>
          {PAGES.map((item, index) => (
            <View
              key={item.title}
              style={[
                styles.dot,
                { backgroundColor: index === page ? palette.primary : palette.muted },
              ]}
            />
          ))}
        </View>
        <AuroraSurface style={styles.nextButton} onPress={isLast ? () => void finish() : nextPage}>
          <Text style={[styles.nextText, { color: auroraSurfaceText.text }]}>
            {isLast ? "เริ่มจดเลย" : "ถัดไป"}
          </Text>
        </AuroraSurface>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  skipRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  skip: {
    fontSize: 15,
    fontWeight: "500",
  },
  pager: {
    flex: 1,
  },
  page: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    paddingHorizontal: 32,
  },
  emojiRing: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  emoji: {
    fontSize: 44,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    textAlign: "center",
    lineHeight: 30,
  },
  description: {
    fontSize: 15,
    lineHeight: 23,
    textAlign: "center",
  },
  footer: {
    paddingHorizontal: 24,
    paddingBottom: Platform.OS === "ios" ? 8 : 16,
    gap: 20,
  },
  dots: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  nextButton: {
    height: 52,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  nextText: {
    fontSize: 17,
    fontWeight: "600",
  },
});
