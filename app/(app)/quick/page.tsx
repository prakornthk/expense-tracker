import { Keyboard } from "lucide-react";

/**
 * จดด่วน deep-link (ATLA-613) — ปลายทางของ iOS Shortcut:
 * /quick?text=60%20กาแฟ&type=income → pre-fill ช่องจดด่วนด้านบน (ไม่ auto-submit)
 * เปิดแบบไม่มี param → หน้าธรรมดา พิมพ์ปกติได้เหมือนเดิมทุกอย่าง
 */
export default function QuickPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">จดด่วน</h1>
      <p className="flex items-start gap-2 text-sm text-muted-foreground">
        <Keyboard className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          พิมพ์รายการในช่องด้านบน เช่น <span className="font-mono">60 กาแฟ</span> — ตัวเลขแรกคือจำนวนเงิน
          ระบบทายหมวดจาก keyword ให้เอง แล้วกดบันทึก 1 ครั้ง
        </span>
      </p>
    </div>
  );
}
