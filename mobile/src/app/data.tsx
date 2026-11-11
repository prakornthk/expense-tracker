import { useCallback, useEffect, useState } from "react";
import { router } from "expo-router";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  exportBackupAndShare,
  importBackupFromPicker,
  importNiiskBackupFromPicker,
} from "@/lib/backup-files";
import { getLocalDb } from "@/lib/db-native";
import { countRows, type RowCounts } from "@/lib/store";
import { refreshWidgetData } from "@/lib/widget-data";
import { ErrorCard } from "@/components/ui/ErrorCard";
import { AuroraSurface } from "@/components/ui/AuroraSurface";
import { Skeleton } from "@/components/ui/Skeleton";
import { auroraSurfaceText } from "@/theme/palette";
import { useAuroraTheme } from "@/theme/ThemeProvider";

/**
 * ข้อมูล & สำรอง (มติ 4 — local-first ไม่มี server ให้ sync: backup/ย้ายเครื่องด้วยไฟล์)
 * - ส่งออกไฟล์ JSON ครบทุกตารางผ่าน share sheet (AC4.1)
 * - นำเข้าไฟล์สำรอง JSON — ย้ายเครื่อง/กู้คืน dedupe ไม่ซ้ำ (AC4.2/AC4.3)
 * - นำเข้าประวัติเดิมจาก DB backup ของ server เก่าบน NiSK (.db) ครั้งเดียว (AC5)
 * โครง/theme เดิมของแอป (AC8.4 — ไม่เริ่มภาษาดีไซน์ใหม่)
 */
export default function DataScreen() {
  const { palette } = useAuroraTheme();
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
          <PressableLink label="ย้อนกลับ" onPress={() => router.back()} color={palette.primary} />
          <Text style={[styles.title, { color: palette.foreground }]}>ข้อมูล</Text>
          <View style={styles.headerSpacer} />
        </View>

        <View style={styles.statsCard}>
          <Text style={[styles.statsTitle, { color: palette.foreground }]}>ข้อมูลในเครื่อง</Text>
          {rows ? (
            <View style={styles.statsRow}>
              <StatCell label="รายการ" value={rows.transactions} palette={palette} />
              <StatCell label="หมวด" value={rows.categories} palette={palette} />
              <StatCell label="คำเรียนรู้" value={rows.keywordCategories} palette={palette} />
            </View>
          ) : (
            <View style={styles.statsRow}>
              <Skeleton width={72} height={40} radius={10} />
              <Skeleton width={72} height={40} radius={10} />
              <Skeleton width={72} height={40} radius={10} />
            </View>
          )}
          <Text style={[styles.statsHint, { color: palette.mutedForeground }]}>
            ข้อมูลทั้งหมดเก็บในเครื่องของคุณ ไม่มีการส่งออกไป server
          </Text>
        </View>

        <Text style={[styles.sectionLabel, { color: palette.foreground }]}>สำรอง / ย้ายเครื่อง</Text>
        <ActionCard
          palette={palette}
          styles={styles}
          title="ส่งออกไฟล์สำรอง (JSON)"
          description="ไฟล์เดียวครบทุกตาราง — แชร์ออกไปเก็บไว้ หรือนำไปนำเข้าเครื่องใหม่"
          busy={busy === "export"}
          disabled={busy !== null}
          onPress={() => void run("export")}
        />
        <ActionCard
          palette={palette}
          styles={styles}
          title="นำเข้าไฟล์สำรอง"
          description="เลือกไฟล์ JSON ที่ส่งออกไว้ — รายการที่มีอยู่แล้วจะไม่ถูกนำเข้าซ้ำ"
          busy={busy === "import"}
          disabled={busy !== null}
          onPress={() => void run("import")}
        />

        <Text style={[styles.sectionLabel, { color: palette.foreground }]}>นำเข้าประวัติเดิม</Text>
        <ActionCard
          palette={palette}
          styles={styles}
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

function PressableLink({
  label,
  onPress,
  color,
}: {
  label: string;
  onPress: () => void;
  color: string;
}) {
  return (
    <Text onPress={onPress} style={{ color, fontSize: 14 }}>
      {label}
    </Text>
  );
}

function StatCell({
  label,
  value,
  palette,
}: {
  label: string;
  value: number;
  palette: ReturnType<typeof useAuroraTheme>["palette"];
}) {
  return (
    <View style={{ alignItems: "center", gap: 2 }}>
      <Text style={{ color: palette.foreground, fontSize: 20, fontWeight: "700" }}>
        {value.toLocaleString("th-TH")}
      </Text>
      <Text style={{ color: palette.mutedForeground, fontSize: 12 }}>{label}</Text>
    </View>
  );
}

interface ActionCardProps {
  palette: ReturnType<typeof useAuroraTheme>["palette"];
  styles: ReturnType<typeof makeStyles>;
  title: string;
  description: string;
  busy: boolean;
  disabled: boolean;
  onPress: () => void;
}

function ActionCard({ palette, styles, title, description, busy, disabled, onPress }: ActionCardProps) {
  return (
    <AuroraSurface
      style={[styles.actionCard, disabled && styles.buttonDisabled]}
      onPress={disabled ? undefined : onPress}
      disabled={disabled}
    >
      <View style={styles.actionTextWrap}>
        <Text style={[styles.actionTitle, { color: palette.foreground }]}>{title}</Text>
        <Text style={[styles.actionDescription, { color: palette.mutedForeground }]}>{description}</Text>
      </View>
      {busy ? (
        <ActivityIndicator color={auroraSurfaceText.text} />
      ) : (
        <Text style={[styles.actionChevron, { color: auroraSurfaceText.text }]}>›</Text>
      )}
    </AuroraSurface>
  );
}

const makeStyles = (palette: ReturnType<typeof useAuroraTheme>["palette"]) =>
  StyleSheet.create({
    safeArea: { flex: 1 },
    container: { padding: 24, gap: 12, paddingBottom: 48 },
    header: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 4,
    },
    headerSpacer: { width: 50 },
    title: { fontSize: 20, fontWeight: "700" },
    statsCard: {
      backgroundColor: palette.card,
      borderRadius: 16,
      padding: 16,
      gap: 10,
    },
    statsTitle: { fontSize: 14, fontWeight: "600" },
    statsRow: { flexDirection: "row", justifyContent: "space-around", alignItems: "center" },
    statsHint: { fontSize: 12 },
    sectionLabel: { fontSize: 14, fontWeight: "600", marginTop: 8 },
    actionCard: {
      borderRadius: 14,
      paddingHorizontal: 16,
      paddingVertical: 14,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    actionTextWrap: { flex: 1, gap: 2 },
    actionTitle: { fontSize: 16, fontWeight: "600" },
    actionDescription: { fontSize: 12, lineHeight: 17 },
    actionChevron: { fontSize: 22, fontWeight: "600" },
    buttonDisabled: { opacity: 0.5 },
    result: { fontSize: 14, lineHeight: 20 },
  });
