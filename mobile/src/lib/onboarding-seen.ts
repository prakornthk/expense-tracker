import * as SecureStore from "expo-secure-store";

/**
 * สถานะ "เคยเห็น onboarding" เก็บใน Keychain ผ่าน expo-secure-store (AC2.2)
 * — Keychain บน iOS อยู่รอด uninstall ทำให้ dev build หมดอายุ 7 วัน/ลงใหม่ ไม่เห็น onboarding ซ้ำ
 * ห้ามย้ายไป AsyncStorage/State ธรรมดา (AC2.3 — โดน reinstall ล้าง)
 */
const ONBOARDING_SEEN_KEY = "onboarding.seen.v1";

export async function hasSeenOnboarding(): Promise<boolean> {
  const value = await SecureStore.getItemAsync(ONBOARDING_SEEN_KEY);
  return value === "1";
}

export async function markOnboardingSeen(): Promise<void> {
  await SecureStore.setItemAsync(ONBOARDING_SEEN_KEY, "1");
}
