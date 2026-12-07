"use client";

/**
 * ตัวนับวันส่วนตัว — วงกลม progress SVG เขียนเอง (stroke-dasharray/dashoffset)
 * ไม่มี chart library — ธีม emerald + tnum ตามการ์ดอื่น (ATLA-888)
 * ความสูงคงที่ (h-28) — skeleton ช่องเดียวกัน โหลดแล้วไม่กระโดด layout
 */
import type { CounterStats } from "@/lib/counter";

const SIZE = 80;
const STROKE = 8;
const R = (SIZE - STROKE) / 2;
const CIRC = 2 * Math.PI * R;

export function DayCounter({ stats }: { stats: CounterStats | null }) {
  if (!stats) {
    return <div className="skeleton h-28 rounded-3xl" aria-hidden />;
  }
  const offset = CIRC * (1 - stats.percent / 100);
  return (
    <section
      className="flex h-28 items-center gap-5 rounded-3xl border hairline bg-card px-5 shadow-sm"
      aria-label="ตัวนับวันส่วนตัว"
    >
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
          <circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={R}
            fill="none"
            strokeWidth={STROKE}
            strokeLinecap="round"
            strokeDasharray={CIRC}
            strokeDashoffset={offset}
            transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
            className="stroke-accent"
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
          {stats.percent}%
        </text>
      </svg>
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-sm text-muted-foreground">ตัวนับวัน</span>
        <span className="tnum truncate text-2xl font-bold">
          วันที่ {stats.dayNumber}
        </span>
        <span className="tnum text-sm text-muted-foreground">
          เหลืออีก {stats.remaining.toLocaleString("th-TH")} วัน
        </span>
      </div>
    </section>
  );
}
