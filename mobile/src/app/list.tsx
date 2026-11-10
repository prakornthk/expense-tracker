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

/**
 * รายการด่วน (AC4.1/AC4.2) — ดูรายการล่าสุด (ค่าเริ่ม: รายการวันนี้ + ย้อนหลัง N รายการ)
 * แก้ (จำนวน/หมวด/โน้ต) และลบผ่าน API เดิม — ผลสะท้อนบนเว็บทันที (ข้อมูลชุดเดียวกัน)
 * keyword learning เกิดฝั่ง server ตาม flow เดิม (PATCH /api/transactions/[id])
 */
const INITIAL_VISIBLE_LIMIT = 20;

export default function TransactionListScreen() {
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
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.center}>
          <ActivityIndicator />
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
          <Text style={styles.back}>ย้อนกลับ</Text>
        </Pressable>
        <Text style={styles.title}>รายการด่วน</Text>
        <Pressable onPress={() => void doLogout()} hitSlop={8}>
          <Text style={styles.logout}>ออกจากระบบ</Text>
        </Pressable>
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      {visible.length === 0 && !error ? (
        <Text style={styles.empty}>ยังไม่มีรายการ — กลับไปจดด่วนได้เลย</Text>
      ) : null}

      <FlatList
        data={visible}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => (
          <Pressable style={styles.row} onPress={() => setEditing(item)}>
            <View style={styles.rowMain}>
              <Text style={styles.rowTitle}>
                {item.note ?? item.category_name ?? (item.type === "income" ? "รายรับ" : "รายจ่าย")}
              </Text>
              <Text style={styles.rowSub}>
                {item.category_name ?? "ไม่มีหมวด"} • {formatDateLabel(item.date, today)}
              </Text>
            </View>
            <Text
              style={[styles.rowAmount, item.type === "income" ? styles.amountIncome : styles.amountExpense]}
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
              <Text style={styles.back}>ปิด</Text>
            </Pressable>
            <Text style={styles.title}>แก้ไขรายการ</Text>
            <Pressable onPress={confirmDelete} hitSlop={8}>
              <Text style={styles.delete}>ลบ</Text>
            </Pressable>
          </View>

          <View style={styles.typeRow}>
            {(["expense", "income"] as const).map((value) => (
              <Pressable
                key={value}
                style={[styles.typeButton, type === value && styles.typeButtonActive]}
                onPress={() => setType(value)}
              >
                <Text style={[styles.typeText, type === value && styles.typeTextActive]}>
                  {value === "expense" ? "รายจ่าย" : "รายรับ"}
                </Text>
              </Pressable>
            ))}
          </View>

          <TextInput
            style={styles.input}
            placeholder="จำนวนเงิน (บาท) เช่น 45.50"
            placeholderTextColor="#8a8a8e"
            keyboardType="decimal-pad"
            value={amountBaht}
            onChangeText={setAmountBaht}
          />
          <TextInput
            style={styles.input}
            placeholder="โน้ต"
            placeholderTextColor="#8a8a8e"
            value={note}
            onChangeText={setNote}
            multiline
          />

          <Text style={styles.label}>หมวด</Text>
          <View style={styles.categoryWrap}>
            <Pressable
              style={[styles.categoryChip, categoryId === null && styles.categoryChipActive]}
              onPress={() => setCategoryId(null)}
            >
              <Text style={[styles.categoryText, categoryId === null && styles.categoryTextActive]}>
                ไม่มีหมวด
              </Text>
            </Pressable>
            {categories.map((category) => (
              <Pressable
                key={category.id}
                style={[styles.categoryChip, categoryId === category.id && styles.categoryChipActive]}
                onPress={() => setCategoryId(category.id)}
              >
                <Text style={[styles.categoryText, categoryId === category.id && styles.categoryTextActive]}>
                  {category.name}
                </Text>
              </Pressable>
            ))}
          </View>

          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Pressable
            style={({ pressed }) => [styles.button, (pressed || busy) && styles.buttonDisabled]}
            disabled={busy}
            onPress={() => void save()}
          >
            {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>บันทึก</Text>}
          </Pressable>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#f5f5f7" },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  container: { flex: 1, padding: 24, gap: 16 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title: { fontSize: 20, fontWeight: "700", color: "#111" },
  back: { fontSize: 14, color: "#208AEF" },
  logout: { fontSize: 14, color: "#208AEF" },
  delete: { fontSize: 14, color: "#c53030", fontWeight: "600" },
  error: { color: "#c53030", fontSize: 14 },
  empty: { fontSize: 14, color: "#8a8a8e", textAlign: "center", marginTop: 32 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#e5e5ea",
  },
  rowMain: { flex: 1, marginRight: 12 },
  rowTitle: { fontSize: 16, color: "#111" },
  rowSub: { fontSize: 12, color: "#8a8a8e", marginTop: 2 },
  rowAmount: { fontSize: 16, fontWeight: "600" },
  amountExpense: { color: "#c05621" },
  amountIncome: { color: "#276749" },
  typeRow: { flexDirection: "row", gap: 8 },
  typeButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "#e5e5ea",
  },
  typeButtonActive: { backgroundColor: "#208AEF" },
  typeText: { fontSize: 14, color: "#3a3a3c", fontWeight: "600" },
  typeTextActive: { color: "#fff" },
  input: {
    borderWidth: 1,
    borderColor: "#d2d2d7",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    backgroundColor: "#fff",
    color: "#111",
  },
  label: { fontSize: 14, fontWeight: "600", color: "#3a3a3c" },
  categoryWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  categoryChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: "#e5e5ea",
  },
  categoryChipActive: { backgroundColor: "#208AEF" },
  categoryText: { fontSize: 14, color: "#3a3a3c" },
  categoryTextActive: { color: "#fff", fontWeight: "600" },
  button: {
    backgroundColor: "#208AEF",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  buttonDisabled: { opacity: 0.5 },
  buttonText: { color: "#fff", fontSize: 16, fontWeight: "600" },
});
