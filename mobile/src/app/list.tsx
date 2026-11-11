import { useCallback, useEffect, useState } from "react";
import { router } from "expo-router";
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ChevronLeft, Database, Plus } from "lucide-react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
  useReducedMotion,
} from "react-native-reanimated";

import { getLocalDb } from "@/lib/db-native";
import {
  deleteTransaction,
  listCategories,
  listTransactions,
  updateTransaction,
} from "@/lib/store";
import {
  formatThb,
  type TransactionType,
  type TransactionUpdateInput,
  type TransactionWithCategory,
  type Category,
} from "@/lib/types";
import { todayBangkok } from "@/lib/datetime";
import { selectRecentTransactions } from "@/lib/recent";
import { parseAmountBahtToSatang } from "@/lib/today-summary";
import { refreshWidgetData } from "@/lib/widget-data";
import { deleteItemHaptic, saveSuccessHaptic } from "@/lib/haptics";
import { ErrorCard } from "@/components/ui/ErrorCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { CategoryCircle } from "@/components/ui/CategoryCircle";
import { SegmentedPill } from "@/components/ui/SegmentedPill";
import { Surface } from "@/components/ui/Surface";
import { TodaySummaryCard } from "@/components/ui/TodaySummaryCard";
import { radius, spacing, type Palette } from "@/theme/palette";
import { fontFamilies, tabularNums, typography } from "@/theme/typography";
import { useAppTheme } from "@/theme/ThemeProvider";

/**
 * รายการด่วน — ดูรายการล่าสุด (ค่าเริ่ม: รายการวันนี้ + ย้อนหลัง N รายการ)
 * แก้ (จำนวน/หมวด/โน้ต) และลบ — ทุกอย่างเกิดบน SQLite บนเครื่อง ใช้ได้ offline
 * แก้หมวด → เรียนรู้ keyword บนเครื่อง (flow เดิมของ PATCH)
 * Redesign (ATLA-639): hero ยอดวันนี้, วงกลมพาสเทลหมวด, list stagger — ไม่แตะ logic
 */
const INITIAL_VISIBLE_LIMIT = 20;

export default function TransactionListScreen() {
  const { palette } = useAppTheme();
  const styles = makeStyles(palette);
  const [loading, setLoading] = useState(true);
  const [transactions, setTransactions] = useState<TransactionWithCategory[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<TransactionWithCategory | null>(null);
  const [todayTotals, setTodayTotals] = useState<{ incomeSatang: number; expenseSatang: number } | null>(null);

  const reload = useCallback(async () => {
    try {
      const db = await getLocalDb();
      const [txs, cats] = await Promise.all([listTransactions(db), listCategories(db)]);
      setTransactions(txs);
      setCategories(cats);
      setError(null);
      const today = todayBangkok();
      const dayRows = txs.filter((tx) => tx.date === today);
      let incomeSatang = 0;
      let expenseSatang = 0;
      for (const row of dayRows) {
        if (row.type === "income") incomeSatang += row.amount;
        else expenseSatang += row.amount;
      }
      setTodayTotals({ incomeSatang, expenseSatang });
    } catch (err) {
      setError(err instanceof Error ? err.message : "ดึงรายการไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void getLocalDb().then(() => {
      if (!cancelled) void reload();
    });
    return () => {
      cancelled = true;
    };
  }, [reload]);

  if (loading) {
    // โหลดครั้งแรก → skeleton รูปร่างจอรายการ แทน spinner เต็มจอ
    return (
      <SafeAreaView style={[styles.safeArea]}>
        <View style={styles.container}>
          <View style={styles.header}>
            <Skeleton width={70} height={16} radius={8} />
            <Skeleton width={110} height={20} radius={8} />
            <Skeleton width={90} height={16} radius={8} />
          </View>
          <Skeleton width="100%" height={140} radius={radius.card} />
          {Array.from({ length: 6 }, (_, i) => (
            <View key={i} style={styles.skeletonRow}>
              <Skeleton width={36} height={36} radius={18} />
              <View style={styles.skeletonRowMain}>
                <Skeleton width="60%" height={16} radius={8} />
                <Skeleton width="40%" height={12} radius={6} />
              </View>
              <Skeleton width={80} height={16} radius={8} />
            </View>
          ))}
        </View>
      </SafeAreaView>
    );
  }

  const today = todayBangkok();
  const visible = selectRecentTransactions(transactions, today, INITIAL_VISIBLE_LIMIT);
  const groups = groupByDate(visible, today);

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button" accessibilityLabel="ย้อนกลับ">
          <ChevronLeft size={20} color={palette.foreground} strokeWidth={1.75} />
        </Pressable>
        <Text style={[styles.title, { color: palette.foreground }]}>รายการด่วน</Text>
        <Pressable onPress={() => router.push("/data")} hitSlop={8} accessibilityRole="button" accessibilityLabel="ข้อมูล">
          <Database size={20} color={palette.primary} strokeWidth={1.75} />
        </Pressable>
      </View>

      {error ? <ErrorCard message={error} onRetry={() => void reload()} style={styles.errorCard} /> : null}
      {!error ? <TodaySummaryCard today={todayTotals} /> : null}
      {visible.length === 0 && !error ? (
        <EmptyState
          icon={Plus}
          title="ยังไม่มีรายการ"
          description="เริ่มจดรายรับ-รายจ่ายรายการแรกได้เลย"
          ctaLabel="ไปจดด่วน"
          onCta={() => router.back()}
        />
      ) : null}

      <FlatList
        data={groups}
        keyExtractor={(group) => group.label}
        contentContainerStyle={styles.listContent}
        renderItem={({ item: group }) => (
          <View>
            <Text style={[styles.groupLabel, { color: palette.mutedForeground }]}>{group.label}</Text>
            <Surface style={styles.groupCard}>
              {group.rows.map((row, index) => (
                <ListRow
                  key={row.id}
                  transaction={row}
                  showDivider={index > 0}
                  index={index}
                  onPress={() => setEditing(row)}
                />
              ))}
            </Surface>
          </View>
        )}
      />

      <EditTransactionModal
        transaction={editing}
        categories={categories}
        onClose={() => setEditing(null)}
        onSaved={async () => {
          setEditing(null);
          await reload();
          await refreshWidgetData();
        }}
      />
    </SafeAreaView>
  );
}

interface DateGroup {
  label: string;
  rows: TransactionWithCategory[];
}

function groupByDate(rows: TransactionWithCategory[], today: string): DateGroup[] {
  const groups: DateGroup[] = [];
  for (const row of rows) {
    const label = formatDateLabel(row.date, today);
    const last = groups[groups.length - 1];
    if (last && last.label === label) {
      last.rows.push(row);
    } else {
      groups.push({ label, rows: [row] });
    }
  }
  return groups;
}

function formatDateLabel(date: string, today: string): string {
  if (date === today) return "วันนี้";
  const [year, month, day] = date.split("-");
  return `${day}/${month}/${Number(year) + 543}`;
}

/** list stagger (motion budget ข้อ 3) — โผล่ไล่ระยะเบาๆ; Reduce Motion โผล่ทันที */
function ListRow({
  transaction,
  showDivider,
  index,
  onPress,
}: {
  transaction: TransactionWithCategory;
  showDivider: boolean;
  index: number;
  onPress: () => void;
}) {
  const { palette } = useAppTheme();
  const styles = makeStyles(palette);
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(reduceMotion ? 1 : 0);
  const translateY = useSharedValue(reduceMotion ? 0 : 8);

  useEffect(() => {
    if (reduceMotion) return;
    opacity.value = withDelay(Math.min(index, 8) * 40, withTiming(1, { duration: 220 }));
    translateY.value = withDelay(Math.min(index, 8) * 40, withTiming(0, { duration: 220 }));
  }, [index, opacity, translateY, reduceMotion]);

  const animated = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  const isIncome = transaction.type === "income";

  return (
    <Animated.View style={animated}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        style={({ pressed }) => [styles.row, showDivider ? styles.rowDivider : null, pressed ? styles.rowPressed : null]}
      >
        <CategoryCircle name={transaction.category_name ?? transaction.note} type={transaction.type} />
        <View style={styles.rowMain}>
          <View style={styles.rowTitleRow}>
            <Text style={[styles.rowTitle, { color: palette.foreground }]} numberOfLines={1}>
              {transaction.note ?? transaction.category_name ?? (isIncome ? "รายรับ" : "รายจ่าย")}
            </Text>
            {transaction.category_name ? (
              <View style={[styles.chip, { backgroundColor: palette.accentSoft }]}>
                <Text style={[styles.chipText, { color: palette.primary }]}>{transaction.category_name}</Text>
              </View>
            ) : null}
          </View>
          <Text style={[styles.rowSub, { color: palette.mutedForeground }]}>
            {formatTimeLabel(transaction)}
          </Text>
        </View>
        <Text
          style={[
            styles.rowAmount,
            tabularNums,
            isIncome ? { color: palette.income } : { color: palette.foreground },
          ]}
        >
          {isIncome ? "+" : "−"} {formatThb(transaction.amount)}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

function formatTimeLabel(tx: TransactionWithCategory): string {
  const created = new Date(tx.created_at);
  if (!Number.isNaN(created.getTime())) {
    return created.toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok" });
  }
  return tx.date;
}

interface EditModalProps {
  transaction: TransactionWithCategory | null;
  categories: Category[];
  onClose: () => void;
  onSaved: () => Promise<void>;
}

function EditTransactionModal({ transaction, categories, onClose, onSaved }: EditModalProps) {
  const { palette } = useAppTheme();
  const styles = makeStyles(palette);
  const [amountBaht, setAmountBaht] = useState("");
  const [note, setNote] = useState("");
  const [type, setType] = useState<TransactionType>("expense");
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [initializedFor, setInitializedFor] = useState<number | null>(null);

  // ตั้งค่าเริ่มต้นครั้งเดียวต่อรายการ (remount ไม่ได้เพราะ modal อยู่ใน tree เดิม)
  if (transaction && initializedFor !== transaction.id) {
    setInitializedFor(transaction.id);
    setAmountBaht((transaction.amount / 100).toString());
    setNote(transaction.note ?? "");
    setType(transaction.type);
    setCategoryId(transaction.category_id);
    setError(null);
  }

  const save = async () => {
    if (!transaction || busy) return;
    const amount = parseAmountBahtToSatang(amountBaht);
    if (amount === null) {
      setError("กรุณาระบุจำนวนเงินเป็นจำนวนบวก");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      // payload เต็มตาม flow แก้รายการเดิม — แก้หมวดแล้วแอปเรียนรู้ keyword บนเครื่องให้เอง
      const input: TransactionUpdateInput = {
        amount,
        type,
        category_id: categoryId,
        date: transaction.date,
        note: note.trim() || null,
      };
      await updateTransaction(await getLocalDb(), transaction.id, input);
      saveSuccessHaptic();
      await onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "แก้ไขรายการไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = () => {
    if (!transaction || busy) return;
    Alert.alert("ลบรายการ", "ลบรายการนี้ถาวรจากเครื่อง — ลบเลย?", [
      { text: "ยกเลิก", style: "cancel" },
      {
        text: "ลบ",
        style: "destructive",
        onPress: () => {
          void (async () => {
            setBusy(true);
            try {
              await deleteTransaction(await getLocalDb(), transaction.id);
              deleteItemHaptic();
              await onSaved();
            } catch (err) {
              setError(err instanceof Error ? err.message : "ลบรายการไม่สำเร็จ");
            } finally {
              setBusy(false);
            }
          })();
        },
      },
    ]);
  };

  return (
    <Modal visible={transaction !== null} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.sheetSafe} edges={["top"]}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.container}>
          <View style={styles.sheetHeader}>
            <Text style={[styles.title, { color: palette.foreground }]}>แก้ไขรายการ</Text>
            <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel="ปิด">
              <Text style={[styles.sheetClose, { color: palette.mutedForeground }]}>ปิด</Text>
            </Pressable>
          </View>

          <SegmentedPill
            options={[
              { value: "expense", label: "รายจ่าย" },
              { value: "income", label: "รายรับ" },
            ]}
            value={type}
            onChange={setType}
          />

          <TextInput
            style={[styles.input, { borderColor: palette.border, backgroundColor: palette.background, color: palette.foreground }]}
            placeholder="จำนวนเงิน (บาท) เช่น 45.50"
            placeholderTextColor={palette.mutedForeground}
            keyboardType="decimal-pad"
            value={amountBaht}
            onChangeText={setAmountBaht}
          />
          <TextInput
            style={[styles.input, { borderColor: palette.border, backgroundColor: palette.background, color: palette.foreground }]}
            placeholder="โน้ต"
            placeholderTextColor={palette.mutedForeground}
            value={note}
            onChangeText={setNote}
            multiline
          />

          <Text style={[styles.label, { color: palette.foreground }]}>หมวด</Text>
          <View style={styles.categoryWrap}>
            <CategoryChip
              label="ไม่มีหมวด"
              active={categoryId === null}
              onPress={() => setCategoryId(null)}
            />
            {categories.map((category) => (
              <CategoryChip
                key={category.id}
                label={category.name}
                active={categoryId === category.id}
                onPress={() => setCategoryId(category.id)}
              />
            ))}
          </View>

          {error ? <ErrorCard message={error} /> : null}

          <View style={styles.sheetFooter}>
            <Pressable onPress={confirmDelete} hitSlop={8} accessibilityRole="button" accessibilityLabel="ลบรายการ">
              <Text style={[styles.deleteText, { color: palette.destructive }]}>ลบรายการ</Text>
            </Pressable>
            <PrimaryButton label="บันทึก" busy={busy} onPress={() => void save()} style={styles.sheetSave} />
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

function CategoryChip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const { palette } = useAppTheme();
  const styles = makeStyles(palette);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={[
        styles.categoryChip,
        active
          ? { backgroundColor: palette.accentSoft, borderColor: palette.primary }
          : { backgroundColor: palette.background, borderColor: palette.border },
      ]}
    >
      <Text
        style={[
          styles.categoryText,
          { color: active ? palette.primary : palette.foreground },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const makeStyles = (palette: Palette) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: palette.background, paddingHorizontal: spacing.gutter, gap: spacing.section },
    sheetSafe: { flex: 1, backgroundColor: palette.background, padding: spacing.gutter },
    container: { flex: 1, gap: spacing.section },
    header: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingTop: 8,
    },
    title: { ...typography.title },
    sheetHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    sheetClose: { ...typography.body },
    errorCard: { marginBottom: 4 },
    skeletonRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingVertical: 10,
    },
    skeletonRowMain: { flex: 1, gap: 6 },
    listContent: {
      paddingBottom: 48,
    },
    groupLabel: {
      ...typography.caption,
      fontFamily: fontFamilies.medium,
      marginBottom: 8,
    },
    groupCard: { overflow: "hidden" },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: spacing.gutter,
      paddingVertical: spacing.row,
    },
    rowDivider: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: palette.border,
    },
    rowPressed: { backgroundColor: palette.secondary },
    rowMain: { flex: 1, gap: 2 },
    rowTitleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    rowTitle: { ...typography.body, fontFamily: fontFamilies.medium, flexShrink: 1 },
    chip: {
      borderRadius: radius.pill,
      paddingHorizontal: 8,
      paddingVertical: 2,
    },
    chipText: { ...typography.micro, fontFamily: fontFamilies.medium },
    rowSub: { ...typography.caption },
    rowAmount: { ...typography.body, fontFamily: fontFamilies.semibold },
    input: {
      borderWidth: 1,
      borderRadius: radius.field,
      paddingHorizontal: 16,
      paddingVertical: 12,
      fontSize: typography.body.fontSize,
      fontFamily: fontFamilies.regular,
    },
    label: { ...typography.body, fontFamily: fontFamilies.semibold },
    categoryWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    categoryChip: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: radius.pill,
      borderWidth: 1,
    },
    categoryText: { ...typography.bodySmall },
    sheetFooter: {
      marginTop: "auto",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 16,
      paddingBottom: 16,
    },
    deleteText: { ...typography.body, fontFamily: fontFamilies.medium },
    sheetSave: { flex: 1 },
  });
