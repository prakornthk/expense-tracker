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
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ApiError, formatThb, isLoggedIn, logout, quickEntry, type QuickEntryResult, type TransactionType } from "@/lib/api";
import { parseQuickEntry } from "@/lib/parser";

/**
 * จอจดด่วน — พิมพ์ `60 กาแฟ` กด Enter จบบรรทัดเดียว (parity กับเว็บ)
 * จำนวนเงินตรวจเบื้องต้นด้วย parser ที่ port มา (lib/parser.ts เดิมของเว็บ)
 * ทายหมวด + บันทึกเกิดฝั่ง server ผ่าน POST /api/quick-entry — ข้อมูลชุดเดียวกัน
 * (keyword learning ทำโดย server flow เดิม — แอปไม่ implement ซ้ำ)
 */
export default function QuickEntryScreen() {
  const [checking, setChecking] = useState(true);
  const [text, setText] = useState("");
  const [type, setType] = useState<TransactionType>("expense");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<QuickEntryResult | null>(null);

  useEffect(() => {
    let cancelled = false;
    isLoggedIn().then((loggedIn) => {
      if (cancelled) return;
      if (loggedIn) {
        setChecking(false);
      } else {
        router.replace("/login");
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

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
    try {
      const result = await quickEntry(value, type);
      setSaved(result);
      setText("");
    } catch (err) {
      // session หมดอายุ/ไม่ถูกต้อง → กลับจอ login (AC5.2: 401/403 ทุกกรณี)
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        router.replace("/login");
        return;
      }
      setError(err instanceof Error ? err.message : "บันทึกไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }, [text, busy, type]);

  const doLogout = useCallback(async () => {
    await logout();
    router.replace("/login");
  }, []);

  if (checking) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.center}>
          <ActivityIndicator />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.container}
      >
        <View style={styles.header}>
          <Text style={styles.title}>จดด่วน</Text>
          <Pressable onPress={() => void doLogout()} hitSlop={8}>
            <Text style={styles.logout}>ออกจากระบบ</Text>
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
          placeholder={type === "expense" ? "เช่น 60 กาแฟ" : "เช่น 500 ขายของ"}
          placeholderTextColor="#8a8a8e"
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

        {error ? <Text style={styles.error}>{error}</Text> : null}
        {saved ? (
          <Text style={saved.type === "income" ? styles.savedIncome : styles.savedExpense}>
            บันทึกแล้ว: {saved.type === "income" ? "รับ" : "จ่าย"} {formatThb(saved.amount)}
            {" • "}
            {saved.category_name ?? "ไม่มีหมวด"}
          </Text>
        ) : null}

        <Pressable
          style={({ pressed }) => [styles.button, (pressed || busy || !text.trim()) && styles.buttonDisabled]}
          disabled={busy || !text.trim()}
          onPress={() => void submit()}
        >
          {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>บันทึก</Text>}
        </Pressable>

        <Text style={styles.hint}>
          บันทึกแล้วจะขึ้นบนเว็บ money.quantumatr.com ทันที (ข้อมูลชุดเดียวกัน)
        </Text>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#f5f5f7" },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  container: { flex: 1, padding: 24, gap: 16 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title: { fontSize: 28, fontWeight: "700", color: "#111" },
  logout: { fontSize: 14, color: "#208AEF" },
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
    paddingVertical: 14,
    fontSize: 18,
    backgroundColor: "#fff",
    color: "#111",
  },
  error: { color: "#c53030", fontSize: 14 },
  savedExpense: { color: "#c05621", fontSize: 14, fontWeight: "600" },
  savedIncome: { color: "#276749", fontSize: 14, fontWeight: "600" },
  button: {
    backgroundColor: "#208AEF",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  buttonDisabled: { opacity: 0.5 },
  buttonText: { color: "#fff", fontSize: 16, fontWeight: "600" },
  hint: { fontSize: 12, color: "#8a8a8e", textAlign: "center" },
});
