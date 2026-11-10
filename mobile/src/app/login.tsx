import { useState } from "react";
import { router } from "expo-router";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { login } from "@/lib/api";
import { ErrorCard } from "@/components/ui/ErrorCard";
import { AuroraSurface } from "@/components/ui/AuroraSurface";
import { auroraSurfaceText } from "@/theme/palette";
import { useAuroraTheme } from "@/theme/ThemeProvider";

/**
 * จอล็อกอิน — ใช้รหัสเดิมผ่าน POST /api/auth/login (backend เดิม ไม่แก้)
 * Visual polish (ATLA-622): token Aurora + ErrorCard + ปุ่มหลักพื้น aurora (AC1.4)
 */
export default function LoginScreen() {
  const { palette } = useAuroraTheme();
  const styles = makeStyles(palette);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    const value = password.trim();
    if (!value || busy) return;
    setBusy(true);
    setError(null);
    try {
      await login(value);
      router.replace("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "ล็อกอินไม่สำเร็จ");
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.container}
      >
        <View style={styles.header}>
          <Text style={styles.title}>Expense Tracker</Text>
          <Text style={styles.subtitle}>ใช้รหัสเดิมกับเว็บ money.quantumatr.com</Text>
        </View>
        <TextInput
          style={styles.input}
          placeholder="รหัสผ่าน"
          placeholderTextColor={palette.mutedForeground}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          value={password}
          onChangeText={setPassword}
          onSubmitEditing={() => void submit()}
          returnKeyType="go"
        />
        {error ? <ErrorCard message={error} style={styles.errorCard} /> : null}
        <AuroraSurface
          style={[styles.button, (busy || !password.trim()) && styles.buttonDisabled]}
          onPress={busy || !password.trim() ? undefined : () => void submit()}
          disabled={busy || !password.trim()}
        >
          {busy ? (
            <ActivityIndicator color={auroraSurfaceText.text} />
          ) : (
            <Text style={[styles.buttonText, { color: auroraSurfaceText.text }]}>เข้าสู่ระบบ</Text>
          )}
        </AuroraSurface>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const makeStyles = (palette: ReturnType<typeof useAuroraTheme>["palette"]) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: palette.background },
    container: { flex: 1, justifyContent: "center", padding: 24, gap: 16 },
    header: { gap: 4 },
    title: {
      fontSize: 28,
      fontWeight: "700",
      textAlign: "center",
      color: palette.foreground,
    },
    subtitle: {
      fontSize: 14,
      textAlign: "center",
      color: palette.mutedForeground,
    },
    input: {
      borderWidth: 1,
      borderColor: palette.input,
      borderRadius: 12,
      paddingHorizontal: 16,
      paddingVertical: 12,
      fontSize: 16,
      backgroundColor: palette.card,
      color: palette.foreground,
    },
    errorCard: { marginTop: 4 },
    button: {
      borderRadius: 12,
      paddingVertical: 14,
      alignItems: "center",
    },
    buttonDisabled: { opacity: 0.5 },
    buttonText: { fontSize: 16, fontWeight: "600" },
  });
