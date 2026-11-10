import { StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native";

import { useAuroraTheme } from "@/theme/ThemeProvider";

interface ErrorCardProps {
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  style?: StyleProp<ViewStyle>;
  messageStyle?: StyleProp<TextStyle>;
}

/**
 * การ์ด error ตาม token (card + destructive) พร้อมปุ่ม "ลองใหม่" (AC5.2)
 * ใช้แทนข้อความ setError red text ลอยๆ
 */
export function ErrorCard({ message, onRetry, retryLabel = "ลองใหม่", style, messageStyle }: ErrorCardProps) {
  const { palette } = useAuroraTheme();

  return (
    <View
      accessibilityRole="alert"
      style={[
        styles.card,
        {
          backgroundColor: palette.card,
          borderColor: palette.destructive,
        },
        style,
      ]}
    >
      <Text style={[styles.message, { color: palette.destructive }, messageStyle]}>{message}</Text>
      {onRetry ? (
        <View style={[styles.retryButton, { backgroundColor: palette.destructive }]}>
          <Text style={[styles.retryText, { color: palette.cardForeground }]} onPress={onRetry} accessibilityRole="button">
            {retryLabel}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  message: {
    fontSize: 14,
    lineHeight: 20,
  },
  retryButton: {
    alignSelf: "flex-start",
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  retryText: {
    fontSize: 14,
    fontWeight: "600",
  },
});
