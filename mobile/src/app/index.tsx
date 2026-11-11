import { useCallback, useEffect, useState } from "react";
import { router } from "expo-router";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Database, List } from "lucide-react-native";

import { parseQuickEntry } from "@/lib/parser";
import { getLocalDb } from "@/lib/db-native";
import { countRows, listTransactionsByDate, quickEntry } from "@/lib/store";
import { formatThb, type QuickEntryResult, type TransactionType } from "@/lib/types";
import { todayBangkok } from "@/lib/datetime";
import { refreshWidgetData } from "@/lib/widget-data";
import { summarizeToday } from "@/lib/today-summary";
import { ErrorCard } from "@/components/ui/ErrorCard";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { SegmentedPill } from "@/components/ui/SegmentedPill";
import { SpringCheckmark } from "@/components/ui/SpringCheckmark";
import { Surface } from "@/components/ui/Surface";
import { TextField } from "@/components/ui/TextField";
import { TodaySummaryCard } from "@/components/ui/TodaySummaryCard";
import { saveSuccessHaptic } from "@/lib/haptics";
import { radius, spacing, type Palette } from "@/theme/palette";
import { fontFamilies, tabularNums, typography } from "@/theme/typography";
import { useAppTheme } from "@/theme/ThemeProvider";

/**
 * จอจดด่วน — พิมพ์ `60 กาแฟ` กด Enter จบบรรทัดเดียว (parity กับเว็บเดิม)
 * local-first (ADR-0002): ทายหมวดจากตารางเรียนรู้ใน SQLite บนเครื่อง บันทึกลงเครื่องทันที
 * ไม่มีบัญชี/ล็อกอิน/เน็ต — ใช้ได้ตั้งแต่ launch แรก
 * Redesign (ATLA-639): hero ตัวเลขใหญ่ + แถวย่อย 3 ช่อง, pill segmented, Lucide icons — ไม่แตะ logic
 */
export default function QuickEntryScreen() {
  const { palette } = useAppTheme();
  const styles = makeStyles(palette);
  const [text, setText] = useState("");
  const [type, setType] = useState<TransactionType>("expense");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<QuickEntryResult | null>(null);
  const [today, setToday] = useState<{ incomeSatang: number; expenseSatang: number } | null>(null);
  /** จำนวนรายการทั้งหมดบนเครื่อง — ใช้ตัดสินแสดง hint ใต้การ์ดเฉพาะผู้ใช้ใหม่เท่านั้น */
  const [totalTransactions, setTotalTransactions] = useState<number | null>(null);

  const loadToday = useCallback(async () => {
    try {
      const db = await getLocalDb();
      const summary = summarizeToday(await listTransactionsByDate(db, todayBangkok()));
      setToday({ incomeSatang: summary.incomeSatang, expenseSatang: summary.expenseSatang });
      setTotalTransactions((await countRows(db)).transactions);
    } catch {
      // ยอดวันนี้เป็นข้อมูลเสริม — โหลดไม่ได้ไม่กระทบ flow จดด่วน รอบหลังบันทึกถัดไปจะลองใหม่
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    getLocalDb()
      .then(() => {
        if (!cancelled) void loadToday();
      })
      .catch(() => {
        if (!cancelled) void loadToday();
      });
    void refreshWidgetData();
    return () => {
      cancelled = true;
    };
  }, [loadToday]);

  const submit = useCallback(async () => {
    const value = text.trim();
    if (!value || busy) return;
    // ตรวจเบื้องบ้ด้วย parser ตัวเดิม — ไม่มีตัวเลขไม่ต้องเสียรอบบันทึก
    const parsed = parseQuickEntry(value, []);
    if (parsed.amountSatang === null) {
      setError("ไม่พบจำนวนเงิน — พิมพ์จำนวนนำหน้า เช่น 60 กาแฟ");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const db = await getLocalDb();
      const result = await quickEntry(db, value, type);
      setSaved(result);
      setText("");
      saveSuccessHaptic();
      void refreshWidgetData();
      void loadToday();
    } catch (err) {
      setError(err instanceof Error ? err.message : "บันทึกไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }, [text, busy, type, loadToday]);

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.container}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <Text style={[styles.title, { color: palette.foreground }]}>จดด่วน</Text>
            <View style={styles.headerLinks}>
              <HeaderIconButton icon={List} label="รายการ" onPress={() => router.push("/list")} />
              <HeaderIconButton icon={Database} label="ข้อมูล" onPress={() => router.push("/data")} />
            </View>
          </View>

          <TodaySummaryCard today={today} animate />

          <Surface style={styles.entryCard}>
            <Text style={[styles.sectionTitle, { color: palette.foreground }]}>จดรายการ</Text>
            <SegmentedPill
              options={[
                { value: "expense", label: "รายจ่าย" },
                { value: "income", label: "รายรับ" },
              ]}
              value={type}
              onChange={setType}
            />
            <TextField
              placeholder={type === "expense" ? "เช่น 60 กาแฟ" : "เช่น 500 ขายของ"}
              value={text}
              onChangeText={(value) => {
                setText(value);
                setError(null);
                setSaved(null);
              }}
              onSubmitEditing={() => void submit()}
              returnKeyType="done"
              autoFocus
            />

            {error ? <ErrorCard message={error} /> : null}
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

            <PrimaryButton label="บันทึก" onPress={() => void submit()} disabled={!text.trim()} busy={busy} />
          </Surface>

          {totalTransactions === 0 ? (
            <Text style={[styles.hint, { color: palette.mutedForeground }]}>
              ข้อมูลเก็บในเครื่องของคุณ ใช้ได้แม้ไม่มีอินเทอร์เน็ต — สำรอง/ย้ายเครื่องได้ที่หน้า ข้อมูล
            </Text>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function HeaderIconButton({
  icon: Icon,
  label,
  onPress,
}: {
  icon: typeof List;
  label: string;
  onPress: () => void;
}) {
  const { palette } = useAppTheme();
  const styles = makeStyles(palette);
  return (
    <View style={styles.headerIconWrap}>
      <Surface onPress={onPress} style={styles.headerIcon} accessibilityLabel={label}>
        <Icon size={18} color={palette.primary} strokeWidth={1.75} />
      </Surface>
      <Text style={[styles.headerIconLabel, { color: palette.mutedForeground }]}>{label}</Text>
    </View>
  );
}

/**
 * Hero ยอดวันนี้ — ย้ายไป TodaySummaryCard (ใช้ร่วมจอรายการ)
 */
const makeStyles = (palette: Palette) =>
  StyleSheet.create({
    safeArea: { flex: 1 },
    container: { flex: 1 },
    scroll: {
      padding: spacing.gutter,
      gap: spacing.section,
      paddingBottom: spacing.listEnd,
    },
    header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
    title: { ...typography.display, color: palette.foreground },
    headerLinks: { flexDirection: "row", gap: 12 },
    headerIconWrap: { alignItems: "center", gap: spacing.labelGap },
    headerIcon: {
      width: 40,
      height: 40,
      borderRadius: radius.pill,
      alignItems: "center",
      justifyContent: "center",
    },
    headerIconLabel: { ...typography.micro },
    entryCard: {
      padding: spacing.gutter,
      gap: spacing.section,
    },
    sectionTitle: { ...typography.title },
    input: {
      borderWidth: 1,
      borderRadius: radius.field,
      paddingHorizontal: 16,
      paddingVertical: 14,
      fontSize: typography.body.fontSize,
      fontFamily: fontFamilies.regular,
    },
    savedRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    savedText: { ...typography.bodySmall, fontFamily: fontFamilies.semibold, flexShrink: 1, ...tabularNums },
    hint: { ...typography.caption, textAlign: "center", alignSelf: "center" },
  });
