import { useCallback, useEffect, useState } from "react";
import { router } from "expo-router";
import {
  ActivityIndicator,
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

import {
  ApiError,
  deleteTransaction,
  formatThb,
  isLoggedIn,
  listCategories,
  listTransactions,
  logout,
  updateTransaction,
  type Category,
  type TransactionType,
  type TransactionUpdateInput,
  type TransactionWithCategory,
} from "@/lib/api";
import { todayBangkok } from "@/lib/datetime";
import { selectRecentTransactions } from "@/lib/recent";
import { parseAmountBahtToSatang } from "@/lib/today-summary";
import { refreshWidgetData } from "@/lib/widget-data";
import { deleteItemHaptic, saveSuccessHaptic } from "@/lib/haptics";
import { ErrorCard } from "@/components/ui/ErrorCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { AuroraSurface } from "@/components/ui/AuroraSurface";
import { auroraSurfaceText } from "@/theme/palette";
import { useAuroraTheme } from "@/theme/ThemeProvider";

/**
 * รายการด่วน (AC4.1/AC4.2) — ดูรายการล่าสุด (ค่าเริ่ม: รายการวันนี้ + ย้อนหลัง N รายการ)
 * แก้ (จำนวน/หมวด/โน้ต) และลบผ่าน API เดิม — ผลสะท้อนบนเว็บทันที (ข้อมูลชุดเดียวกัน)
 * keyword learning เกิดฝั่ง server ตาม flow เดิม (PATCH /api/transactions/[id])
 * Visual polish (ATLA-622): token Aurora, skeleton, EmptyState, ErrorCard, haptic (AC4.1)
 */
const INITIAL_VISIBLE_LIMIT = 20;

export default function TransactionListScreen() {
  const { palette } = useAuroraTheme();
  const styles = makeStyles(palette);
  const [loading, setLoading] = useState(true);
  const [transactions, setTransactions] = useState<TransactionWithCategory[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<TransactionWithCategory | null>(null);

  const handleAuthError = useCallback((err: unknown) => {
    if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
      router.replace("/login");
      return true;
    }
    return false;
  }, []);

  const reload = useCallback(async () => {
    try {
      const [txs, cats] = await Promise.all([listTransactions(), listCategories()]);
      setTransactions(txs);
      setCategories(cats);
      setError(null);
    } catch (err) {
      if (!handleAuthError(err)) {
        setError(err instanceof Error ? err.message : "ดึงรายการไม่สำเร็จ");
      }
    } finally {
      setLoading(false);
    }
  }, [handleAuthError]);

  useEffect(() => {
    let cancelled = false;
    isLoggedIn().then((loggedIn) => {
      if (cancelled) return;
      if (loggedIn) void reload();
      else router.replace("/login");
    });
    return () => {
      cancelled = true;
    };
  }, [reload]);

  const doLogout = useCallback(async () => {
    await logout();
    router.replace("/login");
  }, []);

  if (loading) {
    // โหลดครั้งแรก → skeleton รูปร่างจอรายการ (AC3.3) แทน ActivityIndicator เต็มจอ
    return (
      <SafeAreaView style={[styles.safeArea]}>
        <View style={styles.container}>
          <View style={styles.header}>
            <Skeleton width={70} height={16} radius={8} />
            <Skeleton width={110} height={20} radius={8} />
            <Skeleton width={90} height={16} radius={8} />
          </View>
          {Array.from({ length: 8 }, (_, i) => (
            <View key={i} style={styles.skeletonRow}>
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

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={8}>
          <Text style={[styles.link, { color: palette.primary }]}>ย้อนกลับ</Text>
        </Pressable>
        <Text style={[styles.title, { color: palette.foreground }]}>รายการด่วน</Text>
        <Pressable onPress={() => void doLogout()} hitSlop={8}>
          <Text style={[styles.link, { color: palette.primary }]}>ออกจากระบบ</Text>
        </Pressable>
      </View>

      {error ? <ErrorCard message={error} onRetry={() => void reload()} style={styles.errorCard} /> : null}
      {visible.length === 0 && !error ? (
        <EmptyState
          emoji="🧾"
          title="ยังไม่มีรายการ"
          description="เริ่มจดรายรับ-รายจ่ายรายการแรกได้เลย"
          ctaLabel="ไปจดด่วน"
          onCta={() => router.back()}
        />
      ) : null}

      <FlatList
        data={visible}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => (
          <Pressable
            style={[styles.row, { backgroundColor: palette.card, borderBottomColor: palette.border }]}
            onPress={() => setEditing(item)}
          >
            <View style={styles.rowMain}>
              <Text style={[styles.rowTitle, { color: palette.foreground }]}>
                {item.note ?? item.category_name ?? (item.type === "income" ? "รายรับ" : "รายจ่าย")}
              </Text>
              <Text style={[styles.rowSub, { color: palette.mutedForeground }]}>
                {item.category_name ?? "ไม่มีหมวด"} • {formatDateLabel(item.date, today)}
              </Text>
            </View>
            <Text
              style={[
                styles.rowAmount,
                item.type === "income"
                  ? { color: palette.income }
                  : { color: palette.expense },
              ]}
            >
              {item.type === "income" ? "+" : "−"} {formatThb(item.amount)}
            </Text>
          </Pressable>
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
        onAuthError={handleAuthError}
      />
    </SafeAreaView>
  );
}

function formatDateLabel(date: string, today: string): string {
  if (date === today) return "วันนี้";
  const [year, month, day] = date.split("-");
  return `${day}/${month}/${Number(year) + 543}`;
}

interface EditModalProps {
  transaction: TransactionWithCategory | null;
  categories: Category[];
  onClose: () => void;
  onSaved: () => Promise<void>;
  onAuthError: (err: unknown) => boolean;
}

function EditTransactionModal({ transaction, categories, onClose, onSaved, onAuthError }: EditModalProps) {
  const { palette } = useAuroraTheme();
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
      // payload เต็มตาม flow แก้รายการของเว็บ — server เรียนรู้ keyword จากโน้ต+หมวดให้เอง
      const input: TransactionUpdateInput = {
        amount,
        type,
        category_id: categoryId,
        date: transaction.date,
        note: note.trim() || null,
      };
      await updateTransaction(transaction.id, input);
      saveSuccessHaptic();
      await onSaved();
    } catch (err) {
      if (!onAuthError(err)) {
        setError(err instanceof Error ? err.message : "แก้ไขรายการไม่สำเร็จ");
      }
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = () => {
    if (!transaction || busy) return;
    Alert.alert("ลบรายการ", "ลบรายการนี้ถาวรบนเว็บด้วย — ลบเลย?", [
      { text: "ยกเลิก", style: "cancel" },
      {
        text: "ลบ",
        style: "destructive",
        onPress: () => {
          void (async () => {
            setBusy(true);
            try {
              await deleteTransaction(transaction.id);
              deleteItemHaptic();
              await onSaved();
            } catch (err) {
              if (!onAuthError(err)) {
                setError(err instanceof Error ? err.message : "ลบรายการไม่สำเร็จ");
              }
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
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.container}>
          <View style={styles.header}>
            <Pressable onPress={onClose} hitSlop={8}>
              <Text style={[styles.link, { color: palette.primary }]}>ปิด</Text>
            </Pressable>
            <Text style={[styles.title, { color: palette.foreground }]}>แก้ไขรายการ</Text>
            <Pressable onPress={confirmDelete} hitSlop={8}>
              <Text style={[styles.link, { color: palette.destructive, fontWeight: "600" }]}>ลบ</Text>
            </Pressable>
          </View>

          <View style={styles.typeRow}>
            {(["expense", "income"] as const).map((value) => {
              const active = type === value;
              return active ? (
                <AuroraSurface key={value} style={styles.typeButtonActive}>
                  <Text style={[styles.typeTextActive, { color: auroraSurfaceText.text }]}>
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
            style={[styles.input, { borderColor: palette.input, backgroundColor: palette.card, color: palette.foreground }]}
            placeholder="จำนวนเงิน (บาท) เช่น 45.50"
            placeholderTextColor={palette.mutedForeground}
            keyboardType="decimal-pad"
            value={amountBaht}
            onChangeText={setAmountBaht}
          />
          <TextInput
            style={[styles.input, { borderColor: palette.input, backgroundColor: palette.card, color: palette.foreground }]}
            placeholder="โน้ต"
            placeholderTextColor={palette.mutedForeground}
            value={note}
            onChangeText={setNote}
            multiline
          />

          <Text style={[styles.label, { color: palette.foreground }]}>หมวด</Text>
          <View style={styles.categoryWrap}>
            <Pressable
              style={[
                styles.categoryChip,
                categoryId === null
                  ? { backgroundColor: palette.primary }
                  : { backgroundColor: palette.secondary },
              ]}
              onPress={() => setCategoryId(null)}
            >
              <Text
                style={[
                  styles.categoryText,
                  categoryId === null
                    ? { color: palette.primaryForeground, fontWeight: "600" }
                    : { color: palette.secondaryForeground },
                ]}
              >
                ไม่มีหมวด
              </Text>
            </Pressable>
            {categories.map((category) => {
              const active = categoryId === category.id;
              return (
                <Pressable
                  key={category.id}
                  style={[
                    styles.categoryChip,
                    active
                      ? { backgroundColor: palette.primary }
                      : { backgroundColor: palette.secondary },
                  ]}
                  onPress={() => setCategoryId(category.id)}
                >
                  <Text
                    style={[
                      styles.categoryText,
                      active
                        ? { color: palette.primaryForeground, fontWeight: "600" }
                        : { color: palette.secondaryForeground },
                    ]}
                  >
                    {category.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {error ? <ErrorCard message={error} /> : null}
          <AuroraSurface
            style={[styles.button, busy && styles.buttonDisabled]}
            onPress={busy ? undefined : () => void save()}
            disabled={busy}
          >
            {busy ? (
              <ActivityIndicator color={auroraSurfaceText.text} />
            ) : (
              <Text style={[styles.buttonText, { color: auroraSurfaceText.text }]}>บันทึก</Text>
            )}
          </AuroraSurface>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const makeStyles = (palette: ReturnType<typeof useAuroraTheme>["palette"]) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: palette.background },
    container: { flex: 1, padding: 24, gap: 16 },
    header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
    title: { fontSize: 20, fontWeight: "700" },
    link: { fontSize: 14 },
    errorCard: { marginBottom: 4 },
    skeletonRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingVertical: 10,
    },
    skeletonRowMain: { flex: 1, gap: 6 },
    row: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: StyleSheet.hairlineWidth,
    },
    rowMain: { flex: 1, marginRight: 12 },
    rowTitle: { fontSize: 16 },
    rowSub: { fontSize: 12, marginTop: 2 },
    rowAmount: { fontSize: 16, fontWeight: "600" },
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
    typeTextActive: { fontSize: 14, fontWeight: "600" },
    input: {
      borderWidth: 1,
      borderRadius: 12,
      paddingHorizontal: 16,
      paddingVertical: 12,
      fontSize: 16,
    },
    label: { fontSize: 14, fontWeight: "600" },
    categoryWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    categoryChip: {
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 16,
    },
    categoryText: { fontSize: 14 },
    button: {
      borderRadius: 12,
      paddingVertical: 14,
      alignItems: "center",
    },
    buttonDisabled: { opacity: 0.5 },
    buttonText: { fontSize: 16, fontWeight: "600" },
  });
