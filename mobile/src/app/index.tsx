import { useCallback, useEffect, useState } from "react";
import { router } from "expo-router";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ApiError, formatThb, isLoggedIn, listTransactions, logout, quickEntry, type QuickEntryResult, type TransactionType, type TransactionWithCategory } from "@/lib/api";
import { enqueueQuickEntry } from "@/lib/offline-queue";
import { parseQuickEntry } from "@/lib/parser";
import { useSyncQueue } from "@/lib/use-sync-queue";
import { refreshWidgetData } from "@/lib/widget-data";
import { summarizeToday } from "@/lib/today-summary";
import { AuroraSurface } from "@/components/ui/AuroraSurface";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";
import { ErrorCard } from "@/components/ui/ErrorCard";
import { OfflineBanner } from "@/components/ui/OfflineBanner";
import { QuickEntrySkeleton } from "@/components/ui/Skeleton";
import { SpringCheckmark } from "@/components/ui/SpringCheckmark";
import { saveSuccessHaptic } from "@/lib/haptics";
import { auroraSurfaceText } from "@/theme/palette";
import { useAuroraTheme } from "@/theme/ThemeProvider";

/**
 * จอจดด่วน — พิมพ์ `60 กาแฟ` กด Enter จบบรรทัดเดียว (parity กับเว็บ)
 * จำนวนเงินตรวจเบื้องบ้ด้วย parser ที่ port มา (lib/parser.ts เดิมของเว็บ)
 * ทายหมวด + บันทึกเกิดฝั่ง server ผ่าน POST /api/quick-entry — ข้อมูลชุดเดียวกัน
 * (keyword learning ทำโดย server flow เดิม — แอปไม่ implement ซ้ำ)
 * เน็ตหลุด → เก็บคิว offline (โครงเดียวกับเว็บ ATLA-611) sync เองเมื่อกลับออนไลน์
 * บันทึก/sync สำเร็จ → อัปเดตยอดวันนี้ให้ Home Screen widget ผ่าน App Group
 * Visual polish (ATLA-622): token Aurora, skeleton, checkmark spring, haptic, banner offline
 */
export default function QuickEntryScreen() {
  const { palette } = useAuroraTheme();
  const styles = makeStyles(palette);
  const [checking, setChecking] = useState(true);
  const [text, setText] = useState("");
  const [type, setType] = useState<TransactionType>("expense");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<QuickEntryResult | null>(null);
  const [offlineSaved, setOfflineSaved] = useState(false);
  const [today, setToday] = useState<{ income: number; expense: number } | null>(null);

  const afterDataChanged = useCallback(() => {
    void refreshWidgetData();
    void loadToday();
  }, []);

  const loadToday = useCallback(async () => {
    try {
      const txs: TransactionWithCategory[] = await listTransactions();
      const summary = summarizeToday(txs);
      setToday({ income: summary.incomeSatang / 100, expense: summary.expenseSatang / 100 });
    } catch {
      // ยอดวันนี้เป็นข้อมูลเสริม — โหลดไม่ได้ไม่กระทบ flow จดด่วน รอบหน้าหลังบันทึกถัดไปจะลองใหม่
    }
  }, []);

  const { pendingCount, syncing, refreshPending } = useSyncQueue(afterDataChanged);

  useEffect(() => {
    let cancelled = false;
    isLoggedIn().then((loggedIn) => {
      if (cancelled) return;
      if (loggedIn) {
        setChecking(false);
        afterDataChanged();
      } else {
        router.replace("/login");
      }
    });
    return () => {
      cancelled = true;
    };
  }, [afterDataChanged]);

  const submit = useCallback(async () => {
    const value = text.trim();
    if (!value || busy) return;
    // ตรวจเบื้องต้นฝั่งแอปด้วย parser ตัวเดียวกับเว็บ — ไม่มีตัวเลขไม่ต้องเสีย round-trip
    const parsed = parseQuickEntry(value, []);
    if (parsed.amountSatang === null) {
      setError("ไม่พบจำนวนเงิน — พิมพ์จำนวนนำหน้า เช่น 60 กาแฟ");
      return;
    }
    setBusy(true);
    setError(null);
    setOfflineSaved(false);
    try {
      const result = await quickEntry(value, type);
      setSaved(result);
      setText("");
      saveSuccessHaptic();
      afterDataChanged();
    } catch (err) {
      // session หมดอายุ/ไม่ถูกต้อง → กลับจอ login (AC5.2: 401/403 ทุกกรณี)
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        router.replace("/login");
        return;
      }
      if (err instanceof ApiError) {
        // server ปฏิเสธชัดเจน (4xx/5xx) — ไม่จด offline ทับ เพราะ server อาจเดาหมวดไม่ได้จริง
        setError(err.message);
        setBusy(false);
        return;
      }
      // ไม่มีการตอบกลับ = ปัญหาเครือข่าย → เก็บคิว offline ส่งเองเมื่อกลับออนไลน์
      await enqueueQuickEntry(value, type);
      setSaved(null);
      setText("");
      setOfflineSaved(true);
      await refreshPending();
    } finally {
      setBusy(false);
    }
  }, [text, busy, type, afterDataChanged, refreshPending]);

  const doLogout = useCallback(async () => {
    await logout();
    router.replace("/login");
  }, []);

  if (checking) {
    // ช่วง checking session เดิมเป็น ActivityIndicator เต็มจอ → skeleton ของจอนี้ (AC3.3)
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.background }]}>
        <QuickEntrySkeleton />
      </SafeAreaView>
    );
  }

  const bannerStatus = syncing ? "syncing" : pendingCount > 0 ? "offline" : null;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.container}
      >
        <View style={styles.header}>
          <Text style={[styles.title, { color: palette.foreground }]}>จดด่วน</Text>
          <View style={styles.headerLinks}>
            <Pressable onPress={() => router.push("/list")} hitSlop={8}>
              <Text style={[styles.link, { color: palette.primary }]}>รายการ</Text>
            </Pressable>
            <Pressable onPress={() => void doLogout()} hitSlop={8}>
              <Text style={[styles.link, { color: palette.primary }]}>ออกจากระบบ</Text>
            </Pressable>
          </View>
        </View>

        <OfflineBanner status={bannerStatus} />

        <View style={styles.typeRow}>
          {(["expense", "income"] as const).map((value) => {
            const active = type === value;
            return active ? (
              <AuroraSurface key={value} style={styles.typeButtonActive}>
                <Text style={[styles.typeText, { color: auroraSurfaceText.text }]}>
                  {value === "expense" ? "รายจ่าย" : "รายรับ"}
                </Text>
              </AuroraSurface>
            ) : (
              <Pressable
                key={value}
                style={[styles.typeButton, { backgroundColor: palette.secondary }]}
                onPress={() => setType(value)}
              >
                <Text style={[styles.typeText, { color: palette.secondaryForeground }]}>
                  {value === "expense" ? "รายจ่าย" : "รายรับ"}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <TextInput
          style={[
            styles.input,
            {
              borderColor: palette.input,
              backgroundColor: palette.card,
              color: palette.foreground,
            },
          ]}
          placeholder={type === "expense" ? "เช่น 60 กาแฟ" : "เช่น 500 ขายของ"}
          placeholderTextColor={palette.mutedForeground}
          value={text}
          onChangeText={(value) => {
            setText(value);
            setError(null);
            setSaved(null);
            setOfflineSaved(false);
          }}
          onSubmitEditing={() => void submit()}
          returnKeyType="done"
          autoFocus
        />

        {error ? <ErrorCard message={error} /> : null}
        {offlineSaved ? (
          <Text style={[styles.offline, { color: palette.expense }]}>
            จดไว้ในเครื่องแล้ว — จะส่งขึ้นเองเมื่อกลับออนไลน์
          </Text>
        ) : null}
        {saved ? (
          <View style={styles.savedRow}>
            <SpringCheckmark visible={saved !== null} />
            <Text
              style={[
                styles.savedText,
                { color: saved.type === "income" ? palette.income : palette.expense },
              ]}
            >
              บันทึกแล้ว: {saved.type === "income" ? "รับ" : "จ่าย"} {formatThb(saved.amount)}
              {" • "}
              {saved.category_name ?? "ไม่มีหมวด"}
            </Text>
          </View>
        ) : null}

        <AuroraSurface
          style={[styles.button, (busy || !text.trim()) && styles.buttonDisabled]}
          onPress={busy || !text.trim() ? undefined : () => void submit()}
          disabled={busy || !text.trim()}
        >
          {busy ? (
            <ActivityIndicator color={auroraSurfaceText.text} />
          ) : (
            <Text style={[styles.buttonText, { color: auroraSurfaceText.text }]}>บันทึก</Text>
          )}
        </AuroraSurface>

        <TodaySummaryRow today={today} />

        <Text style={[styles.hint, { color: palette.mutedForeground }]}>
          บันทึกแล้วจะขึ้นบนเว็บ money.quantumatr.com ทันที (ข้อมูลชุดเดียวกัน)
        </Text>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/**
 * ยอดวันนี้บนจอหลัก (AC1.2 hero aurora + AC4.3 ตัวเลขนับแบบ animate)
 * ข้อมูลจาก summarizeToday (lib ของ ATLA-619 อ่านอย่างเดียว) — รายรับเขียว รายจ่ายแดง-ส้ม (AC1.5)
 */
function TodaySummaryRow({ today }: { today: { income: number; expense: number } | null }) {
  const { palette } = useAuroraTheme();
  const styles = makeStyles(palette);
  const net = today ? today.income - today.expense : 0;
  return (
    <AuroraSurface style={styles.hero}>
      {today ? (
        <View style={styles.heroInner}>
          <View style={styles.heroCell}>
            <Text style={[styles.heroLabel, { color: auroraSurfaceText.textMuted }]}>ยอดวันนี้ (สุทธิ)</Text>
            <AnimatedNumber
              value={net}
              format={(v) => formatThb(Math.round(v * 100))}
              style={[styles.heroValue, { color: auroraSurfaceText.text }]}
            />
          </View>
          <View style={styles.heroCell}>
            <Text style={[styles.heroLabel, { color: auroraSurfaceText.textMuted }]}>รายรับ</Text>
            <AnimatedNumber
              value={today.income}
              format={(v) => formatThb(Math.round(v * 100))}
              style={[styles.heroValue, { color: auroraSurfaceText.text }]}
            />
          </View>
          <View style={styles.heroCell}>
            <Text style={[styles.heroLabel, { color: auroraSurfaceText.textMuted }]}>รายจ่าย</Text>
            <AnimatedNumber
              value={today.expense}
              format={(v) => formatThb(Math.round(v * 100))}
              style={[styles.heroValue, { color: auroraSurfaceText.text }]}
            />
          </View>
        </View>
      ) : (
        <View style={styles.heroInner}>
          <View style={styles.heroCell}>
            <Text style={[styles.heroLabel, { color: auroraSurfaceText.textMuted }]}>ยอดวันนี้</Text>
            <Text style={[styles.heroValue, { color: auroraSurfaceText.text }]}>—</Text>
          </View>
        </View>
      )}
    </AuroraSurface>
  );
}

const makeStyles = (palette: ReturnType<typeof useAuroraTheme>["palette"]) =>
  StyleSheet.create({
    safeArea: { flex: 1 },
    container: { flex: 1, padding: 24, gap: 16 },
    header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
    title: { fontSize: 28, fontWeight: "700" },
    headerLinks: { flexDirection: "row", gap: 16 },
    link: { fontSize: 14 },
    typeRow: { flexDirection: "row", gap: 8 },
    typeButton: {
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: 20,
    },
    typeButtonActive: {
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: 20,
    },
    typeText: { fontSize: 14, fontWeight: "600" },
    input: {
      borderWidth: 1,
      borderRadius: 12,
      paddingHorizontal: 16,
      paddingVertical: 14,
      fontSize: 18,
    },
    offline: { fontSize: 14, fontWeight: "600" },
    savedRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    savedText: { fontSize: 14, fontWeight: "600", flexShrink: 1 },
    button: {
      borderRadius: 12,
      paddingVertical: 14,
      alignItems: "center",
      justifyContent: "center",
      minHeight: 50,
    },
    buttonDisabled: { opacity: 0.5 },
    buttonText: { fontSize: 16, fontWeight: "600" },
    hero: {
      borderRadius: 16,
      minHeight: 76,
    },
    heroInner: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 14,
      paddingHorizontal: 18,
      gap: 24,
    },
    heroCell: { gap: 2 },
    heroLabel: { fontSize: 12 },
    heroValue: { fontSize: 20, fontWeight: "700" },
    hint: { fontSize: 12, textAlign: "center" },
  });
