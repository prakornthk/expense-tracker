import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";

import { useAppTheme } from "@/theme/ThemeProvider";
import { radius, type Palette } from "@/theme/palette";
import { fontFamilies, typography } from "@/theme/typography";

interface SegmentedPillOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedPillProps<T extends string> {
  options: readonly SegmentedPillOption<T>[];
  value: T;
  onChange: (value: T) => void;
  style?: StyleProp<ViewStyle>;
}

/**
 * Pill segmented control โค้ง 999px (โครงที่เจ้าของอนุมัติจาก tunnel ATLA-640)
 * segment ไม่ active จางบนพื้น secondary, active = การ์ด + เงาเบา
 */
export function SegmentedPill<T extends string>({ options, value, onChange, style }: SegmentedPillProps<T>) {
  const { palette, mode } = useAppTheme();
  const styles = makeStyles(palette, mode);

  return (
    <View style={[styles.track, style]} accessibilityRole="tablist">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            style={[styles.segment, active ? styles.segmentActive : null]}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
          >
            <Text style={[styles.label, active ? styles.labelActive : null]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const makeStyles = (palette: Palette, mode: "light" | "dark") =>
  StyleSheet.create({
    track: {
      flexDirection: "row",
      backgroundColor: palette.secondary,
      borderRadius: radius.pill,
      padding: 3,
    },
    segment: {
      flex: 1,
      paddingVertical: 7,
      paddingHorizontal: 16,
      borderRadius: radius.pill,
      alignItems: "center",
    },
    segmentActive: {
      backgroundColor: palette.card,
      shadowColor: mode === "light" ? palette.shadowColor ?? palette.foreground : "transparent",
      shadowOpacity: mode === "light" ? 0.08 : 0,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 1 },
      elevation: 1,
    },
    label: {
      ...typography.bodySmall,
      fontFamily: fontFamilies.medium,
      color: palette.mutedForeground,
    },
    labelActive: {
      fontFamily: fontFamilies.semibold,
      color: palette.foreground,
    },
  });
