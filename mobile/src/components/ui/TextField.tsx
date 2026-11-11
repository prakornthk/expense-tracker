import { useState } from "react";
import { StyleSheet, TextInput, type StyleProp, type TextInputProps, type TextStyle } from "react-native";

import { useAppTheme } from "@/theme/ThemeProvider";
import { radius } from "@/theme/palette";
import { fontFamilies, typography } from "@/theme/typography";

type TextFieldProps = TextInputProps & {
  style?: StyleProp<TextStyle>;
};

/**
 * ช่องกรอกมาตรฐาน — hairline border ปกติ, focus เปลี่ยนขอบ emerald + ring จาง (palette.ring)
 * กติกา focus ring ทางการ: accent ทึบ 28% (light) / 38% (dark) — ไม่ใช้ outline เริ่มต้นของเบราว์เซอร์
 */
export function TextField({ style, ...props }: TextFieldProps) {
  const { palette } = useAppTheme();
  const [focused, setFocused] = useState(false);

  return (
    <TextInput
      {...props}
      onBlur={() => setFocused(false)}
      onFocus={() => setFocused(true)}
      placeholderTextColor={palette.mutedForeground}
      style={[
        styles.field,
        {
          backgroundColor: palette.background,
          borderColor: focused ? palette.primary : palette.border,
          color: palette.foreground,
          // outlineStyle: "none" — ปิด outline เริ่มต้นของเบราว์เซอร์ (RN type ไม่มี "none" เลยต้อง cast)
          outlineStyle: "none" as unknown as TextStyle["outlineStyle"],
          boxShadow: focused ? `0 0 0 3px ${palette.ring}` : "0 0 0 0px transparent",
        },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  field: {
    borderWidth: 1,
    borderRadius: radius.field,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: typography.body.fontSize,
    fontFamily: fontFamilies.regular,
  },
});
