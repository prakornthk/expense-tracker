import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import type { LucideIcon } from "lucide-react-native";

import { useAppTheme } from "@/theme/ThemeProvider";
import { fontFamilies, typography } from "@/theme/typography";
import { PrimaryButton } from "./PrimaryButton";

interface EmptyStateProps {
  /** ไอคอน Lucide — ห้ามอิโมจิ (มติ ATLA-639) */
  icon: LucideIcon;
  title: string;
  description?: string;
  ctaLabel?: string;
  onCta?: () => void;
  style?: StyleProp<ViewStyle>;
}

/**
 * จอรายการว่าง — ไอคอน tint บนวงกลม accentSoft + ข้อความนำ + hint (ฐาน AC สถานะว่าง ATLA-639)
 */
export function EmptyState({ icon: Icon, title, description, ctaLabel, onCta, style }: EmptyStateProps) {
  const { palette } = useAppTheme();

  return (
    <View style={[styles.container, style]} accessibilityLabel={title}>
      <View style={[styles.iconRing, { backgroundColor: palette.accentSoft }]}>
        <Icon size={28} color={palette.primary} strokeWidth={1.75} />
      </View>
      <Text style={[styles.title, { color: palette.foreground }]}>{title}</Text>
      {description ? (
        <Text style={[styles.description, { color: palette.mutedForeground }]}>{description}</Text>
      ) : null}
      {ctaLabel && onCta ? (
        <PrimaryButton label={ctaLabel} onPress={onCta} style={styles.cta} />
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
  iconRing: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    ...typography.body,
    fontFamily: fontFamilies.semibold,
    textAlign: "center",
  },
  description: {
    ...typography.bodySmall,
    textAlign: "center",
  },
  cta: {
    marginTop: 4,
    width: 180,
  },
});
