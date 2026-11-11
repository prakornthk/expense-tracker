import { Platform } from "react-native";
import { requireNativeModule } from "expo-modules-core";

import { getLocalDb } from "@/lib/db-native";
import { listTransactionsByDate } from "@/lib/store";
import { summarizeToday } from "@/lib/today-summary";
import { todayBangkok } from "@/lib/datetime";

/**
 * ยอดวันนี้ → App Group (`group.com.quantumatr.expensetracker`) + reload timeline ของ widget
 * แหล่งข้อมูล = SQLite บนเครื่อง (local-first, ADR-0002) — ยอดบน widget ตรงกับแอป
 * ทุกกรณีรวมถึง offline (AC6.1) — เรียกหลังทุกครั้งที่ข้อมูลอาจเปลี่ยน: จดสำเร็จ,
 * แก้/ลบรายการ, เปิดแอปมา, import ข้อมูล
 * (กลไก refresh คงเดิม AC6.2: ฝั่งแอปผลักข้อมูล + WidgetCenter reload, ฝั่ง widget ต่ออายุ
 * timeline ที่เที่ยงคืน Asia/Bangkok เป็นต้นไป)
 */
interface WidgetDataModule {
  saveTodaySummary(
    expenseSatang: number,
    incomeSatang: number,
    dateString: string,
    updatedAtIso: string
  ): Promise<boolean>;
}

export async function refreshWidgetData(): Promise<boolean> {
  if (Platform.OS !== "ios") return false;
  try {
    const widget = requireNativeModule<WidgetDataModule>("WidgetData");
    const db = await getLocalDb();
    const summary = summarizeToday(await listTransactionsByDate(db, todayBangkok()));
    return await widget.saveTodaySummary(
      summary.expenseSatang,
      summary.incomeSatang,
      summary.date,
      new Date().toISOString()
    );
  } catch {
    // native module ไม่มี (Expo Go / ก่อน prebuild) — widget ใช้ค่าเดิมต่อไป
    return false;
  }
}
