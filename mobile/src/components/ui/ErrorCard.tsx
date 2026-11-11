import { Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import { AlertCircle } from "lucide-react-native";

import { useAppTheme } from "@/theme/ThemeProvider";
import { radius } from "@/theme/palette";
import { fontFamilies, typography } from "@/theme/typography";

interface ErrorCardProps {
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  style?: StyleProp<ViewStyle>;
  messageStyle?: StyleProp<TextStyle>;
}

/**
 * การ์ด error — ไอคอน tint + ข้อความ + ปุ่ม "ลองใหม่" (ฐาน AC สถานะ error ATLA-639)
 */
export function ErrorCard({ message, onRetry, retryLabel = "ลองใหม่", style, messageStyle }: ErrorCardProps) {
  const { palette } = useAppTheme();

  return (
    <View
      accessibilityRole="alert"
      style={[
        styles.card,
        {
          backgroundColor: palette.card,
          borderColor: palette.border,
        },
        style,
      ]}
    >
      <View style={styles.row}>
        <View style={[styles.iconRing, { backgroundColor: palette.secondary }]}>
          <AlertCircle size={18} color={palette.destructive} strokeWidth={1.75} />
        </View>
        <Text style={[styles.message, { color: palette.destructive }, messageStyle]}>{message}</Text>
      </View>
      {onRetry ? (
        <Pressable
          onPress={onRetry}
          accessibilityRole="button"
          style={[styles.retryButton, { backgroundColor: palette.card, borderColor: palette.border }]}
        >
          <Text style={[styles.retryText, { color: palette.foreground }]}>{retryLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.field,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  iconRing: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  message: {
    ...typography.bodySmall,
    flex: 1,
  },
  retryButton: {
    alignSelf: "flex-start",
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  retryText: {
    ...typography.bodySmall,
    fontFamily: fontFamilies.semibold,
  },
});
