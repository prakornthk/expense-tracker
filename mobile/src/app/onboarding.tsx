import { useRef, useState } from "react";
import { router } from "expo-router";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { HardDriveDownload, WifiOff, Zap, type LucideIcon } from "lucide-react-native";

import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { markOnboardingSeen } from "@/lib/onboarding-seen";
import { radius, spacing, type Palette } from "@/theme/palette";
import { fontFamilies, typography } from "@/theme/typography";
import { useAppTheme } from "@/theme/ThemeProvider";

/**
 * Onboarding ครั้งแรก — 3 จอ ข้ามได้ทุกจอ จบที่จอจดด่วน
 * สถานะ seen เก็บ Keychain ผ่าน expo-secure-store
 * Redesign (ATLA-639): ไอคอน Lucide บนวงกลม accentSoft (ห้ามอิโมจิ), ปุ่มหลัก accent
 */
const PAGES: { Icon: LucideIcon; title: string; description: string }[] = [
  {
    Icon: Zap,
    title: "จดรายรับรายจ่าย จบบรรทัดเดียว",
    description: "พิมพ์ `60 กาแฟ` แล้วกด Enter — แอปแยกจำนวนและหมวดให้เอง เรียนรู้คำที่คุณใช้ประจำ",
  },
  {
    Icon: WifiOff,
    title: "ใช้ได้ทุกที่ ไม่ต้องมีเน็ต",
    description: "ข้อมูลเก็บในเครื่องของคุณ จดได้ทันทีตั้งแต่เปิดใช้ครั้งแรก ไม่ต้องมีบัญชี ไม่ต้องล็อกอิน",
  },
  {
    Icon: HardDriveDownload,
    title: "สำรองและย้ายเครื่องได้",
    description: "ส่งออกข้อมูลเป็นไฟล์สำรอง นำเข้ากลับเครื่องใหม่ได้ทุกเมื่อ — อยู่ในหน้า ข้อมูล",
  },
];

export default function OnboardingScreen() {
  const { palette } = useAppTheme();
  const styles = makeStyles(palette);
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
        {PAGES.map(({ Icon, title, description }) => (
          <View key={title} style={[styles.page, { width: screenWidth }]}>
            <View style={[styles.iconRing, { backgroundColor: palette.accentSoft }]}>
              <Icon size={40} color={palette.primary} strokeWidth={1.75} />
            </View>
            <Text style={[styles.title, { color: palette.foreground }]}>{title}</Text>
            <Text style={[styles.description, { color: palette.mutedForeground }]}>{description}</Text>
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
                { backgroundColor: index === page ? palette.primary : palette.secondary },
              ]}
            />
          ))}
        </View>
        <PrimaryButton label={isLast ? "เริ่มจดเลย" : "ถัดไป"} onPress={isLast ? () => void finish() : nextPage} />
      </View>
    </SafeAreaView>
  );
}

const makeStyles = (palette: Palette) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
    },
    skipRow: {
      flexDirection: "row",
      justifyContent: "flex-end",
      paddingHorizontal: spacing.gutter,
      paddingTop: 8,
    },
    skip: {
      ...typography.bodySmall,
      fontFamily: fontFamilies.medium,
    },
    pager: {
      flex: 1,
    },
    page: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: spacing.section,
      paddingHorizontal: 32,
    },
    iconRing: {
      width: 96,
      height: 96,
      borderRadius: 48,
      alignItems: "center",
      justifyContent: "center",
    },
    title: {
      ...typography.title,
      fontSize: 22,
      lineHeight: 30,
      textAlign: "center",
    },
    description: {
      ...typography.bodySmall,
      textAlign: "center",
    },
    footer: {
      paddingHorizontal: spacing.gutter,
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
  });

void radius;
