"use client";

import { AmountDisplay } from "@/components/amount-display";
import { useCountUp } from "@/components/count-up";
import { formatBahtCompact } from "@/lib/amount";
import type { TodaySummary } from "@/lib/local-store";

/**
 * นับเลขวิ่งจาก 0 ถึงค่าจริงทุกครั้งที่ค่าเปลี่ยน (ATLA-998 กลุ่ม 4 — มติ "นับขึ้นจาก 0")
 * ภาษาเดียวกับ day-counter (components/count-up.ts) · 0.45s ease-out · format ฿ ถูกตลอดการนับ
 * รวมค่าติดลบ (formatBahtCompact ใส่เครื่องหมายลบตลอด) · reduce-motion: แสดงค่าจริงทันที ไม่นับ
 */
function AnimatedValue({ value, className }: { value: number; className?: string }) {
  const display = useCountUp(value, 0.45);
  return (
    <span className={`tnum truncate font-semibold ${className ?? ""}`}>
      ฿{formatBahtCompact(Math.round(display * 100) / 100)}
    </span>
  );
}

/** Card "ยอดวันนี้" — ตัวเลขใหญ่กลาง card + 3 สดมภ์ รายรับ/รายจ่าย/คงเหลือ (W2)
 *  ยอด ≥ ล้าน ย่อหน่วยล้าน/พันล้าน + min-w-0 กันสดมภ์ชนกัน (ATLA-822 polish)
 *  ทุกยอด tick-up จาก 0 (ATLA-998 กลุ่ม 4) — hero ผ่าน AmountDisplay เดิม */
export function SummaryCard({ summary }: { summary: TodaySummary }) {
  const hero = useCountUp(summary.balance, 0.45);
  return (
    <section className="rounded-3xl border hairline bg-card px-6 pb-5 pt-5 shadow-sm">
      <p className="text-center text-sm text-muted-foreground">ยอดวันนี้</p>
      <div className="mt-2 flex min-w-0 justify-center">
        <AmountDisplay value={hero} className="truncate text-[44px] leading-none" />
      </div>
      <div className="mt-5 grid grid-cols-3 border-t hairline pt-4 text-center">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-sm text-muted-foreground">รายรับ</span>
          <AnimatedValue value={summary.income} className="text-income" />
        </div>
        <div className="flex min-w-0 flex-col gap-1 border-x hairline">
          <span className="text-sm text-muted-foreground">รายจ่าย</span>
          <AnimatedValue value={summary.expense} />
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-sm text-muted-foreground">คงเหลือ</span>
          <AnimatedValue value={summary.balance} className="text-income" />
        </div>
      </div>
    </section>
  );
}
