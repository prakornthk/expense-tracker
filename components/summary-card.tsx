"use client";

import { useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { AmountDisplay } from "@/components/amount-display";
import { formatBaht } from "@/lib/amount";
import type { TodaySummary } from "@/lib/local-store";

/** นับเลขวิ่ง (motion budget: นับขึ้น) — reduce-motion แสดงค่าตรง */
function AnimatedValue({ value }: { value: number }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(value);
  const fromRef = useRef(value);

  useEffect(() => {
    if (reduce) {
      fromRef.current = value;
      return;
    }
    const from = fromRef.current;
    if (from === value) return;
    const start = performance.now();
    const duration = 350;
    let frame: number;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(from + (value - from) * eased);
      if (p < 1) frame = requestAnimationFrame(tick);
      else fromRef.current = value;
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, reduce]);

  const display = reduce ? value : shown;

  return (
    <span className="tnum font-semibold text-income">
      ฿{formatBaht(Math.round(display * 100) / 100)}
    </span>
  );
}

/** Card "ยอดวันนี้" — ตัวเลขใหญ่กลาง card + 3 สดมภ์ รายรับ/รายจ่าย/คงเหลือ (W2) */
export function SummaryCard({ summary }: { summary: TodaySummary }) {
  return (
    <section className="rounded-3xl border hairline bg-card px-6 pb-5 pt-5 shadow-sm">
      <p className="text-center text-sm text-muted-foreground">ยอดวันนี้</p>
      <div className="mt-2 flex justify-center">
        <AmountDisplay value={summary.balance} className="text-[44px] leading-none" />
      </div>
      <div className="mt-5 grid grid-cols-3 border-t hairline pt-4 text-center">
        <div className="flex flex-col gap-1">
          <span className="text-sm text-muted-foreground">รายรับ</span>
          <AnimatedValue value={summary.income} />
        </div>
        <div className="flex flex-col gap-1 border-x hairline">
          <span className="text-sm text-muted-foreground">รายจ่าย</span>
          <span className="tnum font-semibold">
            ฿{formatBaht(summary.expense)}
          </span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-sm text-muted-foreground">คงเหลือ</span>
          <AnimatedValue value={summary.balance} />
        </div>
      </div>
    </section>
  );
}
