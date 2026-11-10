import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";

import { useAuroraTheme } from "@/theme/ThemeProvider";
import { auroraSurfaceText } from "@/theme/palette";
import { AuroraSurface } from "./AuroraSurface";

interface EmptyStateProps {
  /** อีโมจิ/สัญลักษณ์นำ — เช่น "🧾" */
  emoji?: string;
  title: string;
  description?: string;
  ctaLabel?: string;
  onCta?: () => void;
  style?: StyleProp<ViewStyle>;
}

/**
 * จอรายการว่าง (AC5.1) — ภาพ/ไอคอน + ข้อความนำภาษาไทย + CTA พาไปจดด่วน ไม่ใช่จอเปล่า
 */
export function EmptyState({ emoji = "🧾", title, description, ctaLabel, onCta, style }: EmptyStateProps) {
  const { palette } = useAuroraTheme();

  return (
    <View style={[styles.container, style]} accessibilityLabel={title}>
      <View style={[styles.emojiRing, { backgroundColor: palette.muted }]}>
        <Text style={styles.emoji}>{emoji}</Text>
      </View>
      <Text style={[styles.title, { color: palette.foreground }]}>{title}</Text>
      {description ? (
        <Text style={[styles.description, { color: palette.mutedForeground }]}>{description}</Text>
      ) : null}
      {ctaLabel && onCta ? (
        <AuroraSurface style={styles.cta} onPress={onCta}>
          <Text style={[styles.ctaText, { color: auroraSurfaceText.text }]}>{ctaLabel}</Text>
        </AuroraSurface>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    gap: 12,
    paddingVertical: 32,
    paddingHorizontal: 24,
  },
  emojiRing: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  emoji: {
    fontSize: 32,
  },
  title: {
    fontSize: 17,
    fontWeight: "600",
    textAlign: "center",
  },
  description: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
  cta: {
    borderRadius: 12,
    marginTop: 4,
    height: 44,
    width: 180,
    alignItems: "center",
    justifyContent: "center",
  },
  ctaText: {
    fontSize: 15,
    fontWeight: "600",
  },
});
