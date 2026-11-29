"use client";

import { motion, useReducedMotion } from "framer-motion";
import { formatThb } from "@/lib/format";
import type { MonthSummary } from "@/lib/types";
import type { CategoryBreakdownRow } from "@/lib/dashboard";

const THAI_MONTHS = [
  "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.",
  "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค.",
];

/** breakdown ตามหมวด — แถบรายหมวดแนวนอน (identity อยู่ที่ป้ายชื่อ ไม่ใช่สี) วาดไล่ยาว (motion ข) */
export function CategoryBarList({
  rows,
  compareRows,
}: {
  rows: CategoryBreakdownRow[];
  compareRows?: CategoryBreakdownRow[];
}) {
  const reduceMotion = useReducedMotion();
  if (rows.length === 0) {
    return (
      <p className="py-4 text-sm text-muted-foreground">
        ยังไม่มีรายจ่ายในเดือนนี้
      </p>
    );
  }
  const max = Math.max(...rows.map((r) => r.expenseSatang));
  const prevByName = new Map(
    (compareRows ?? []).map((r) => [r.category_name, r.expenseSatang])
  );
  return (
    <ul className="space-y-3">
      {rows.map((row) => {
        const pct = max > 0 ? (row.expenseSatang / max) * 100 : 0;
        const prev = prevByName.get(row.category_name);
        const diff = prev !== undefined ? row.expenseSatang - prev : null;
        return (
          <li key={row.category_id ?? "none"}>
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <span className="truncate font-medium">
                {row.category_name ?? "ไม่มีหมวด"}
              </span>
              <span className="shrink-0 tabular-nums text-muted-foreground">
                {formatThb(row.expenseSatang)}
                {diff !== null && diff !== 0 ? (
                  <span className="ml-1 text-xs">
                    ({diff > 0 ? "+" : "−"}
                    {formatThb(Math.abs(diff))})
                  </span>
                ) : null}
              </span>
            </div>
            <div
              className="mt-1 h-2 rounded-full bg-muted"
              role="img"
              aria-label={`${row.category_name ?? "ไม่มีหมวด"} ${formatThb(row.expenseSatang)}`}
            >
              <motion.div
                className="h-2 rounded-full bg-chart-3"
                initial={reduceMotion ? false : { width: 0 }}
                animate={{ width: `${pct}%` }}
                transition={{ duration: 0.6, ease: "easeOut", delay: 0.1 }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * แนวโน้ม 6 เดือน — grouped bars รับ/จ่าย (แยกด้วยความสว่าง + legend + ป้ายเดือน
 * — identity ไม่พึ่งสีอย่างเดียว), hover แต่ละแท่งดูยอดผ่าน <title>, วาดทีละแท่ง (motion ข)
 */
export function TrendChart({ data }: { data: MonthSummary[] }) {
  const reduceMotion = useReducedMotion();
  const width = 320;
  const height = 130;
  const padding = { top: 8, right: 4, bottom: 18, left: 4 };
  const plotHeight = height - padding.top - padding.bottom;
  const slot = (width - padding.left - padding.right) / data.length;
  const barWidth = slot / 3; // 2 แท่ง + ช่องไฟ
  const max = Math.max(1, ...data.flatMap((d) => [d.incomeSatang, d.expenseSatang]));
  const grow = (i: number) =>
    reduceMotion
      ? {}
      : {
          initial: { scaleY: 0 },
          animate: { scaleY: 1 },
          transition: { duration: 0.5, ease: "easeOut" as const, delay: 0.15 + i * 0.07 },
        };

  return (
    <div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full"
        role="img"
        aria-label="แนวโน้มรายรับรายจ่าย 6 เดือน"
      >
        <line
          x1={padding.left}
          x2={width - padding.right}
          y1={height - padding.bottom}
          y2={height - padding.bottom}
          className="stroke-border"
          strokeWidth="1"
        />
        {data.map((d, i) => {
          const x = padding.left + i * slot;
          const incomeH = (d.incomeSatang / max) * plotHeight;
          const expenseH = (d.expenseSatang / max) * plotHeight;
          const label = THAI_MONTHS[Number(d.month.slice(5, 7)) - 1];
          return (
            <g key={d.month}>
              <motion.rect
                x={x + slot * 0.08}
                y={padding.top + plotHeight - incomeH}
                width={barWidth}
                height={Math.max(incomeH, d.incomeSatang > 0 ? 2 : 0)}
                rx="2"
                className="fill-[var(--income)]"
                style={{ originY: 1, transformBox: "fill-box" }}
                {...grow(i)}
              >
                <title>{`${label} รับ ${formatThb(d.incomeSatang)}`}</title>
              </motion.rect>
              <motion.rect
                x={x + slot * 0.08 + barWidth + 2}
                y={padding.top + plotHeight - expenseH}
                width={barWidth}
                height={Math.max(expenseH, d.expenseSatang > 0 ? 2 : 0)}
                rx="2"
                className="fill-[var(--expense)]"
                style={{ originY: 1, transformBox: "fill-box" }}
                {...grow(i)}
              >
                <title>{`${label} จ่าย ${formatThb(d.expenseSatang)}`}</title>
              </motion.rect>
              <text
                x={x + slot / 2}
                y={height - 5}
                textAnchor="middle"
                className="fill-muted-foreground"
                fontSize="9"
              >
                {label}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="mt-2 flex items-center gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-[var(--income)]" aria-hidden />
          รับ
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-[var(--expense)]" aria-hidden />
          จ่าย
        </span>
      </div>
    </div>
  );
}
