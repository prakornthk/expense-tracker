import { ActivityIndicator, Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from "react-native";

import { useAppTheme } from "@/theme/ThemeProvider";
import { radius, type Palette } from "@/theme/palette";
import { fontFamilies } from "@/theme/typography";

interface PrimaryButtonProps {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  busy?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * ปุ่มหลัก E1 — พื้น accent + ตัวอักษร accent-fg, เงานุ่มสั้น (จอละไม่เกิน 2 ชิ้น E1)
 */
export function PrimaryButton({ label, onPress, disabled = false, busy = false, style }: PrimaryButtonProps) {
  const { palette, mode } = useAppTheme();
  const styles = makeStyles(palette, mode);
  const inactive = disabled || busy;

  return (
    <Pressable
      onPress={inactive ? undefined : onPress}
      disabled={inactive}
      style={({ pressed }) => [styles.button, pressed && inactive ? null : styles.pressed, style]}
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy }}
    >
      {busy ? (
        <ActivityIndicator color={palette.primaryForeground} />
      ) : (
        <Text style={styles.label}>{label}</Text>
      )}
    </Pressable>
  );
}

const makeStyles = (palette: Palette, mode: "light" | "dark") =>
  StyleSheet.create({
    button: {
      backgroundColor: palette.primary,
      borderRadius: radius.pill,
      height: 52,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 24,
      shadowColor: mode === "light" ? palette.shadowColor ?? palette.foreground : "transparent",
      shadowOpacity: mode === "light" ? 0.05 : 0,
      shadowRadius: 16,
      shadowOffset: { width: 0, height: 4 },
      elevation: 1,
      opacity: 1,
    },
    pressed: {
      opacity: 0.9,
    },
    label: {
      fontSize: 16,
      fontFamily: fontFamilies.semibold,
      color: palette.primaryForeground,
    },
  });
