import type { TransactionType } from "@/lib/types";

export interface QuickPrefill {
  text: string;
  type: TransactionType | null;
}

/**
 * deep-link จดด่วนจาก iOS Shortcut (ATLA-613): /quick?text=60%20กาแฟ&type=income
 * อ่านเฉพาะบนหน้า /quick — เข้าหน้าอื่นหรือไม่มี param ไม่มีผลใดๆ (พฤติกรรมเดิมครบ)
 * ผู้ใช้ยังต้องกดบันทึกเอง — ฟังก์ชันนี้แค่คืนค่าสำหรับ pre-fill ไม่ยุ่งกับการ submit
 */
export function readQuickPrefill(pathname: string, search: string): QuickPrefill {
  if (pathname !== "/quick") return { text: "", type: null };
  const params = new URLSearchParams(search);
  const text = (params.get("text") ?? "").trim();
  const rawType = params.get("type");
  const type: TransactionType | null =
    rawType === "income" || rawType === "expense" ? rawType : null;
  return { text, type };
}
