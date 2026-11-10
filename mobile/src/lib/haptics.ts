import * as ExpoHaptics from "expo-haptics";

/**
 * Wrapper haptic เดียวของแอป (AC4.1) — เบาเท่านั้น ไม่มี heavy/ซ้ำ
 * อุปกรณ์ที่ไม่รองรับ (เช่น emulator) expo-haptics จะ reject — haptic ล้มเหลวต้องไม่ทำให้ flow พัง
 */
async function fire(action: () => Promise<void>): Promise<void> {
  try {
    await action();
  } catch {
    // ไม่มี Taptic Engine / ยังไม่ได้ grant — ข้ามได้ ไม่มีผลกับ flow หลัก
  }
}

/** เซฟสำเร็จ (จดด่วน/แก้รายการ) — notification เบา */
export function saveSuccessHaptic(): void {
  void fire(() =>
    ExpoHaptics.notificationAsync(ExpoHaptics.NotificationFeedbackType.Success),
  );
}

/** ลบ/ปัดลบรายการ — impact เบา */
export function deleteItemHaptic(): void {
  void fire(() => ExpoHaptics.impactAsync(ExpoHaptics.ImpactFeedbackStyle.Light));
}
