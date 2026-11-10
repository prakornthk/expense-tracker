import { Platform } from "react-native";
import { requireNativeModule } from "expo-modules-core";

import { listTransactions } from "@/lib/api";
import { summarizeToday } from "@/lib/today-summary";

/**
 * ยอดวันนี้ → App Group (`group.com.quantumatr.expensetracker`) + reload timeline ของ widget
 * เรียกหลังทุกครั้งที่ข้อมูลอาจเปลี่ยน: จดสำเร็จ, sync คิว, แก้/ลบรายการ, เปิดแอปมา
 * (AC3.3 — กลไก refresh: ฝั่งแอปผลักข้อมูล + WidgetCenter reload, ฝั่ง widget ต่ออายุ
 * timeline ที่เที่ยงคืน Asia/Bangkok เป็นต้นไป — ยอดสดเมื่อเปิดแอป/ได้ network)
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
    const summary = summarizeToday(await listTransactions());
    return await widget.saveTodaySummary(
      summary.expenseSatang,
      summary.incomeSatang,
      summary.date,
      new Date().toISOString()
    );
  } catch {
    // native module ไม่มี (Expo Go / ก่อน prebuild) หรือยังไม่ได้ login — widget ใช้ค่าเดิมต่อไป
    return false;
  }
}
