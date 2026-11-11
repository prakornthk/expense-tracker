import { useCallback, useEffect, useState } from "react";
import { router } from "expo-router";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ChevronLeft, ChevronRight, FileDown, FileUp, HardDriveDownload } from "lucide-react-native";

import {
  exportBackupAndShare,
  importBackupFromPicker,
  importNiiskBackupFromPicker,
} from "@/lib/backup-files";
import { getLocalDb } from "@/lib/db-native";
import { countRows, type RowCounts } from "@/lib/store";
import { refreshWidgetData } from "@/lib/widget-data";
import { ErrorCard } from "@/components/ui/ErrorCard";
import { Skeleton } from "@/components/ui/Skeleton";
import { Surface } from "@/components/ui/Surface";
import { radius, spacing, type Palette } from "@/theme/palette";
import { fontFamilies, tabularNums, typography } from "@/theme/typography";
import { useAppTheme } from "@/theme/ThemeProvider";

/**
 * ข้อมูล & สำรอง (local-first: backup/ย้ายเครื่องด้วยไฟล์)
 * - ส่งออกไฟล์ JSON ครบทุกตารางผ่าน share sheet
 * - นำเข้าไฟล์สำรอง JSON — ย้ายเครื่อง/กู้คืน dedupe ไม่ซ้ำ
 * - นำเข้าประวัติเดิมจาก DB backup ของ server เก่าบน NiSK (.db) ครั้งเดียว
 * Redesign (ATLA-639): การ์ด E0 + hairline, ไอคอน Lucide, stat 2 คอลัมน์ — ไม่แตะ logic
 */
export default function DataScreen() {
  const { palette } = useAppTheme();
  const styles = makeStyles(palette);
  const [rows, setRows] = useState<RowCounts | null>(null);
  const [busy, setBusy] = useState<null | "export" | "import" | "nisk">(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);

  const reloadCounts = useCallback(async () => {
    try {
      setRows(await countRows(await getLocalDb()));
    } catch {
      // นับแถวไม่สำเร็จไม่กั้น flow หลักของจอนี้
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void getLocalDb().then(() => {
      if (!cancelled) void reloadCounts();
    });
    return () => {
      cancelled = true;
    };
  }, [reloadCounts]);

  const run = useCallback(
    async (kind: "export" | "import" | "nisk") => {
      setBusy(kind);
      setError(null);
      setResult(null);
      try {
        if (kind === "export") {
          const name = await exportBackupAndShare();
          setResult(`ส่งออกไฟล์สำรองแล้ว: ${name}`);
        } else if (kind === "import") {
          const r = await importBackupFromPicker();
          setResult(importResultText(r));
          void refreshWidgetData();
        } else {
          const r = await importNiiskBackupFromPicker();
          setResult(importResultText(r));
          void refreshWidgetData();
        }
        await reloadCounts();
      } catch (err) {
        setError(err instanceof Error ? err.message : "ทำรายการไม่สำเร็จ");
      } finally {
        setBusy(null);
      }
    },
    [reloadCounts]
  );

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.background }]}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <PressableIcon icon={ChevronLeft} label="ย้อนกลับ" onPress={() => router.back()} />
          <Text style={[styles.title, { color: palette.foreground }]}>ข้อมูล</Text>
          <View style={styles.headerSpacer} />
        </View>

        <Surface style={styles.statsCard}>
          <Text style={[styles.statsTitle, { color: palette.foreground }]}>ข้อมูลในเครื่อง</Text>
          {rows ? (
            <View style={styles.statsRow}>
              <StatCell label="รายการ" value={rows.transactions} />
              <StatCell label="หมวด" value={rows.categories} />
              <StatCell label="คำเรียนรู้" value={rows.keywordCategories} />
            </View>
          ) : (
            <View style={styles.statsRow}>
              <Skeleton width={72} height={40} radius={radius.inner} />
              <Skeleton width={72} height={40} radius={radius.inner} />
              <Skeleton width={72} height={40} radius={radius.inner} />
            </View>
          )}
          <Text style={[styles.statsHint, { color: palette.mutedForeground }]}>
            ข้อมูลทั้งหมดเก็บในเครื่องของคุณ ไม่มีการส่งออกไป server
          </Text>
        </Surface>

        <Text style={[styles.sectionLabel, { color: palette.foreground }]}>สำรอง / ย้ายเครื่อง</Text>
        <ActionCard
          styles={styles}
          icon={FileDown}
          title="ส่งออกไฟล์สำรอง (JSON)"
          description="ไฟล์เดียวครบทุกตาราง — แชร์ออกไปเก็บไว้ หรือนำไปนำเข้าเครื่องใหม่"
          busy={busy === "export"}
          disabled={busy !== null}
          onPress={() => void run("export")}
        />
        <ActionCard
          styles={styles}
          icon={FileUp}
          title="นำเข้าไฟล์สำรอง"
          description="เลือกไฟล์ JSON ที่ส่งออกไว้ — รายการที่มีอยู่แล้วจะไม่ถูกนำเข้าซ้ำ"
          busy={busy === "import"}
          disabled={busy !== null}
          onPress={() => void run("import")}
        />

        <Text style={[styles.sectionLabel, { color: palette.foreground }]}>นำเข้าประวัติเดิม</Text>
        <ActionCard
          styles={styles}
          icon={HardDriveDownload}
          title="นำเข้าข้อมูลจาก server เก่า (.db)"
          description="เลือกไฟล์ DB backup จาก money.quantumatr.com เดิม — รายการ/หมวด/คำเรียนรู้เข้าครบ ใช้ครั้งเดียว"
          busy={busy === "nisk"}
          disabled={busy !== null}
          onPress={() => void run("nisk")}
        />

        {error ? <ErrorCard message={error} /> : null}
        {result ? (
          <Text style={[styles.result, { color: palette.primary }]}>{result}</Text>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function importResultText(r: {
  categoriesAdded: number;
  categoriesMatched: number;
  transactionsAdded: number;
  transactionsSkipped: number;
  keywordsAdded: number;
  keywordsSkipped: number;
}): string {
  return [
    `นำเข้าสำเร็จ`,
    `รายการใหม่ ${r.transactionsAdded} (ข้ามที่มีอยู่แล้ว ${r.transactionsSkipped})`,
    `หมวดใหม่ ${r.categoriesAdded} (ตรงกับที่มีอยู่ ${r.categoriesMatched})`,
    `คำเรียนรู้ใหม่ ${r.keywordsAdded}`,
  ].join(" • ");
}

function PressableIcon({
  icon: Icon,
  label,
  onPress,
}: {
  icon: typeof ChevronLeft;
  label: string;
  onPress: () => void;
}) {
  const { palette } = useAppTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.labelGap }}>
      <Icon size={20} color={palette.foreground} strokeWidth={1.75} />
      <Text style={{ color: palette.foreground, fontSize: typography.bodySmall.fontSize, fontFamily: fontFamilies.medium }}>
        {label}
      </Text>
    </View>
  );
}

function StatCell({ label, value }: { label: string; value: number }) {
  const { palette } = useAppTheme();
  return (
    <View style={{ alignItems: "center", gap: 4 }}>
      <Text style={{ color: palette.foreground, ...typography.title, ...tabularNums }}>
        {value.toLocaleString("th-TH")}
      </Text>
      <Text style={{ color: palette.mutedForeground, ...typography.caption }}>{label}</Text>
    </View>
  );
}

interface ActionCardProps {
  styles: ReturnType<typeof makeStyles>;
  icon: typeof FileDown;
  title: string;
  description: string;
  busy: boolean;
  disabled: boolean;
  onPress: () => void;
}

function ActionCard({ styles, icon: Icon, title, description, busy, disabled, onPress }: ActionCardProps) {
  const { palette } = useAppTheme();
  return (
    <Surface
      style={[styles.actionCard, disabled && styles.buttonDisabled]}
      onPress={disabled ? undefined : onPress}
      disabled={disabled}
    >
      <View style={[styles.actionIconRing, { backgroundColor: palette.accentSoft }]}>
        <Icon size={18} color={palette.primary} strokeWidth={1.75} />
      </View>
      <View style={styles.actionTextWrap}>
        <Text style={[styles.actionTitle, { color: palette.foreground }]}>{title}</Text>
        <Text style={[styles.actionDescription, { color: palette.mutedForeground }]}>{description}</Text>
      </View>
      {busy ? (
        <ActivityIndicator color={palette.primary} />
      ) : (
        <ChevronRight size={18} color={palette.mutedForeground} strokeWidth={1.75} />
      )}
    </Surface>
  );
}

const makeStyles = (palette: Palette) =>
  StyleSheet.create({
    safeArea: { flex: 1 },
    container: { padding: spacing.gutter, gap: spacing.section, paddingBottom: spacing.listEnd },
    header: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 4,
    },
    // แผลสมดุลให้ title กึ่งกลางเทียบปุ่มย้อนกลับฝั่งซ้าย — ใช้ค่า 48 จากชุด spacing
    headerSpacer: { width: spacing.listEnd },
    title: { ...typography.title },
    statsCard: {
      padding: spacing.gutter,
      gap: 12,
    },
    statsTitle: { ...typography.body, fontFamily: fontFamilies.semibold },
    statsRow: { flexDirection: "row", justifyContent: "space-around", alignItems: "center" },
    statsHint: { ...typography.caption },
    sectionLabel: {
      ...typography.caption,
      fontFamily: fontFamilies.semibold,
      marginTop: 8,
    },
    actionCard: {
      paddingHorizontal: spacing.gutter,
      paddingVertical: spacing.cardInner,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    actionIconRing: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: "center",
      justifyContent: "center",
    },
    actionTextWrap: { flex: 1, gap: spacing.labelGap },
    actionTitle: { ...typography.body, fontFamily: fontFamilies.semibold },
    actionDescription: { ...typography.caption },
    buttonDisabled: { opacity: 0.5 },
    result: { ...typography.bodySmall },
  });
