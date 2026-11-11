import { StyleSheet, Text, View } from "react-native";

import { AmountText } from "./AmountText";
import { Skeleton } from "./Skeleton";
import { Surface } from "./Surface";
import { radius, spacing, type Palette } from "@/theme/palette";
import { typography } from "@/theme/typography";
import { useAppTheme } from "@/theme/ThemeProvider";

export interface TodayTotals {
  incomeSatang: number;
  expenseSatang: number;
}

/**
 * Hero ยอดวันนี้ — ตัวเลข 40px หนา 700 เป็นพระเอก + แถวย่อย 3 ช่อง (รายรับ/รายจ่าย/คงเหลือ)
 * โครงตามที่เจ้าของอนุมัติจาก tunnel (ATLA-640) — ใช้ร่วมจอจดด่วน/จอรายการ
 */
export function TodaySummaryCard({ today, animate = false }: { today: TodayTotals | null; animate?: boolean }) {
  const { palette } = useAppTheme();
  const styles = makeStyles(palette);
  const net = today ? today.incomeSatang - today.expenseSatang : 0;

  if (!today) {
    return (
      <Surface elevated style={styles.hero}>
        <View style={styles.heroBody}>
          <Skeleton width={160} height={48} radius={radius.inner} />
        </View>
      </Surface>
    );
  }

  return (
    <Surface elevated style={styles.hero}>
      <Text style={[styles.heroLabel, { color: palette.mutedForeground }]}>ยอดวันนี้</Text>
      <AmountText satang={today.expenseSatang} hero animate={animate} />
      <View style={[styles.divider, { backgroundColor: palette.border }]} />
      <View style={styles.heroRow}>
        <View style={styles.heroCell}>
          <Text style={[styles.cellLabel, { color: palette.mutedForeground }]}>รายรับ</Text>
          <AmountText satang={today.incomeSatang} color={palette.income} noDecimals />
        </View>
        <View style={[styles.cellDivider, { backgroundColor: palette.border }]} />
        <View style={styles.heroCell}>
          <Text style={[styles.cellLabel, { color: palette.mutedForeground }]}>รายจ่าย</Text>
          <AmountText satang={today.expenseSatang} noDecimals />
        </View>
        <View style={[styles.cellDivider, { backgroundColor: palette.border }]} />
        <View style={styles.heroCell}>
          <Text style={[styles.cellLabel, { color: palette.mutedForeground }]}>คงเหลือ</Text>
          <AmountText
            satang={net}
            color={net >= 0 ? palette.income : palette.destructive}
            noDecimals
          />
        </View>
      </View>
    </Surface>
  );
}

const makeStyles = (palette: Palette) =>
  StyleSheet.create({
    hero: {
      alignItems: "center",
      paddingVertical: spacing.section,
      paddingHorizontal: spacing.gutter,
      gap: spacing.labelGap,
    },
    heroBody: { paddingVertical: 12 },
    heroLabel: { ...typography.caption },
    divider: { height: StyleSheet.hairlineWidth, alignSelf: "stretch", marginTop: 16 },
    heroRow: {
      flexDirection: "row",
      alignItems: "center",
      marginTop: 12,
      alignSelf: "stretch",
      justifyContent: "space-between",
    },
    heroCell: { flex: 1, alignItems: "center", gap: spacing.labelGap },
    cellDivider: { width: StyleSheet.hairlineWidth, height: 28 },
    cellLabel: { ...typography.caption },
  });
