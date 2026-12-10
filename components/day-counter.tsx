"use client";

/**
 * ตัวนับวันส่วนตัว — วงกลม progress SVG เขียนเอง (stroke-dasharray/dashoffset)
 * ไม่มี chart library — ธีม emerald + tnum ตามการ์ดอื่น (ATLA-888)
 * รอบ delta: ตัวเลขเงินจากตาราง (จ่ายแล้ว/เหลือ/ยอดรวม = วัน × เงิน/วัน) ใต้วงกลมเดิม
 * ความสูงคงที่ (h-44) — skeleton ช่องเดียวกัน โหลดแล้วไม่กระโดด layout
 * S3 (ATLA-948): วงวาดตัวเอง + ตัวเลข count-up ตอนเข้าหน้า (Framer Motion เดิม
 * ไม่เพิ่ม Lottie จุดนี้) — prefers-reduced-motion: แสดงค่าเต็มทันที ไม่มีอนิเมชั่น
 */
import type { CounterMoney, CounterStats } from "@/lib/counter";
import { formatBaht } from "@/lib/amount";
import { animate, motion, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";

const SIZE = 80;
const STROKE = 8;
const R = (SIZE - STROKE) / 2;
const CIRC = 2 * Math.PI * R;

/** นับเลขขึ้น 0 → target ตอนข้อมูลมาถึง (S3) — reduced-motion: ค่าเต็มทันที */
function useCountUp(target: number, duration = 0.9): number {
  const reduce = useReducedMotion();
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (reduce) return;
    const controls = animate(0, target, {
      duration,
      ease: "easeOut",
      onUpdate: (v) => setValue(v),
    });
    return () => controls.stop();
  }, [target, reduce, duration]);
  return reduce ? target : value;
}

function MoneyStat({ label, value }: { label: string; value: number }) {
  const display = useCountUp(value);
  return (
    <div className="flex min-w-0 flex-col gap-0.5 text-center">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="tnum truncate text-sm font-semibold">
        ฿{formatBaht(Math.round(display))}
      </span>
    </div>
  );
}

export function DayCounter({
  stats,
  money,
}: {
  stats: CounterStats | null;
  money: CounterMoney | null;
}) {
  const reduce = useReducedMotion();
  const percent = useCountUp(stats?.percent ?? 0);
  const dayNumber = useCountUp(stats?.dayNumber ?? 0);
  const remaining = useCountUp(stats?.remaining ?? 0);
  if (!stats || !money) {
    return <div className="skeleton h-44 rounded-3xl" aria-hidden />;
  }
  const offset = CIRC * (1 - stats.percent / 100);
  return (
    <section
      className="flex h-44 flex-col justify-between rounded-3xl border hairline bg-card px-5 py-4 shadow-sm"
      aria-label="ตัวนับวันส่วนตัว"
    >
      <div className="flex items-center gap-5">
        <svg
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          width={SIZE}
          height={SIZE}
          role="img"
          aria-label={`ความคืบหน้า ${stats.percent}%`}
          className="shrink-0"
        >
          <circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={R}
            fill="none"
            strokeWidth={STROKE}
            className="stroke-muted"
          />
          {stats.percent > 0 ? (
            <motion.circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={R}
              fill="none"
              strokeWidth={STROKE}
              strokeLinecap="round"
              strokeDasharray={CIRC}
              transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
              className="stroke-accent"
              initial={reduce ? false : { strokeDashoffset: CIRC }}
              animate={{ strokeDashoffset: offset }}
              transition={{ duration: 0.9, ease: "easeOut" }}
            />
          ) : null}
          <text
            x={SIZE / 2}
            y={SIZE / 2}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={17}
            fontWeight={700}
            className="tnum fill-foreground"
          >
            {Math.round(percent)}%
          </text>
        </svg>
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-sm text-muted-foreground">ตัวนับวัน</span>
          <span className="tnum truncate text-2xl font-bold">
            วันที่ {Math.round(dayNumber)}
          </span>
          <span className="tnum text-sm text-muted-foreground">
            เหลืออีก {Math.round(remaining).toLocaleString("th-TH")} วัน
          </span>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-x-3 border-t hairline pt-3">
        <MoneyStat label="จ่ายแล้ว" value={money.paid} />
        <MoneyStat label="เหลืออีก" value={money.remaining} />
        <MoneyStat label="ยอดรวม" value={money.total} />
      </div>
    </section>
  );
}
