"use client";

/**
 * กราฟ 3 ตัวบนจอทบทวน (ATLA-859) — SVG เขียนเองทั้งหมด ไม่มี chart library
 * Interaction เบา: แตะแท่ง → เน้น + โชว์ค่าจริง, แตะซ้ำ/แตะพื้นที่ว่าง → ยกเลิก
 * ไม่มีจอใหม่ ไม่มี drill-down ไม่มี navigation
 */
import { useState } from "react";
import { formatBaht } from "@/lib/amount";
import { categoryFillClass } from "@/lib/category-visual";
import type { CategoryCompareBar, CategoryExpenseBar } from "@/lib/review";

const VB_W = 360;

function truncateLabel(name: string, max = 17): string {
  return name.length > max ? `${name.slice(0, max)}…` : name;
}

/** รายจ่ายแยกตามหมวด — bar แนวนอน สีตระกูล pill หมวด (lib/category-visual) */
export function CategoryExpenseChart({ bars }: { bars: CategoryExpenseBar[] }) {
  const [selected, setSelected] = useState<number | null>(null);
  const max = Math.max(...bars.map((b) => b.expense));
  const rowH = 42;
  const barH = 20;
  const barX = 138;
  const barMaxW = 154;
  const height = bars.length * rowH;
  return (
    <div className="flex flex-col gap-2">
      <p className="tnum min-h-5 text-sm text-muted-foreground" aria-live="polite">
        {selected !== null
          ? `${bars[selected].name ?? "ไม่มีหมวด"} • ฿${formatBaht(bars[selected].expense, { decimals: true })}`
          : ""}
      </p>
      <svg
        viewBox={`0 0 ${VB_W} ${height}`}
        width="100%"
        role="img"
        aria-label="กราฟรายจ่ายแยกตามหมวด"
        className="block select-none"
        onClick={() => setSelected(null)}
      >
        {bars.map((bar, i) => {
          const y = i * rowH + (rowH - barH) / 2;
          const w = Math.max(2, (bar.expense / max) * barMaxW);
          const isSelected = selected === i;
          const dimmed = selected !== null && !isSelected;
          return (
            <g key={bar.name ?? "none"} className={dimmed ? "opacity-40" : undefined}>
              <text
                x={0}
                y={i * rowH + rowH / 2}
                dominantBaseline="central"
                fontSize={12.5}
                className={isSelected ? "fill-foreground font-semibold" : "fill-foreground"}
              >
                {truncateLabel(bar.name ?? "ไม่มีหมวด")}
              </text>
              <rect
                x={barX}
                y={y}
                width={w}
                height={barH}
                rx={5}
                className={`${categoryFillClass(bar.name)} ${isSelected ? "stroke-accent" : ""}`}
                strokeWidth={isSelected ? 1.5 : 0}
              />
              <text
                x={VB_W}
                y={i * rowH + rowH / 2}
                textAnchor="end"
                dominantBaseline="central"
                fontSize={12}
                className="tnum fill-muted-foreground"
              >
                ฿{formatBaht(bar.expense)}
              </text>
              <rect
                x={0}
                y={i * rowH}
                width={VB_W}
                height={rowH}
                fill="transparent"
                className="cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelected(isSelected ? null : i);
                }}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/** รายจ่ายรายวัน — bar ตั้งครบวัน 1 → สิ้นเดือน สี accent emerald */
export function DailyExpenseChart({
  values,
  month,
}: {
  values: number[];
  month: string;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const max = Math.max(...values);
  const n = values.length;
  const padX = 2;
  const slot = (VB_W - padX * 2) / n;
  const barW = Math.max(3, Math.min(slot - 2, 14));
  const plotTop = 10;
  const plotH = 104;
  const baseline = plotTop + plotH;
  const height = baseline + 20;
  const labelDays = [...new Set([1, 10, 20, n])].filter((d) => d >= 1 && d <= n);
  return (
    <div className="flex flex-col gap-2">
      <p className="tnum min-h-5 text-sm text-muted-foreground" aria-live="polite">
        {selected !== null
          ? `${selected + 1} ${month} • ฿${formatBaht(values[selected], { decimals: true })}`
          : ""}
      </p>
      <svg
        viewBox={`0 0 ${VB_W} ${height}`}
        width="100%"
        role="img"
        aria-label="กราฟรายจ่ายรายวันทั้งเดือน"
        className="block select-none"
        onClick={() => setSelected(null)}
      >
        {values.map((v, i) => {
          const h = v === 0 ? 0 : Math.max(2, (v / max) * plotH);
          const x = padX + i * slot + (slot - barW) / 2;
          const isSelected = selected === i;
          return (
            <rect
              key={i}
              x={x}
              y={baseline - h}
              width={barW}
              height={h}
              rx={2}
              className={`fill-accent ${selected !== null && !isSelected ? "opacity-40" : ""} ${
                isSelected ? "stroke-accent" : ""
              }`}
              strokeWidth={isSelected ? 1.5 : 0}
            />
          );
        })}
        <line x1={0} y1={baseline} x2={VB_W} y2={baseline} className="stroke-border" strokeWidth={1} />
        {labelDays.map((d) => (
          <text
            key={d}
            x={padX + (d - 0.5) * slot}
            y={baseline + 14}
            textAnchor="middle"
            fontSize={10}
            className="tnum fill-muted-foreground"
          >
            {d}
          </text>
        ))}
        {values.map((_, i) => (
          <rect
            key={`hit-${i}`}
            x={padX + i * slot}
            y={0}
            width={slot}
            height={height}
            fill="transparent"
            className="cursor-pointer"
            onClick={(e) => {
              e.stopPropagation();
              setSelected(selected === i ? null : i);
            }}
          />
        ))}
      </svg>
    </div>
  );
}

/** เทียบเดือนนี้ vs เดือนก่อนแยกตามหมวด — คู่แท่ง (ทึบ = เดือนนี้, จาง = เดือนก่อน) */
export function CategoryCompareChart({ bars }: { bars: CategoryCompareBar[] }) {
  const [selected, setSelected] = useState<number | null>(null);
  const max = Math.max(...bars.map((b) => Math.max(b.current, b.previous)));
  const rowH = 46;
  const barH = 10;
  const barX = 138;
  const barMaxW = 154;
  const height = bars.length * rowH;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-foreground" aria-hidden />
          เดือนนี้
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-foreground opacity-40" aria-hidden />
          เดือนก่อน
        </span>
      </div>
      <p className="tnum min-h-5 text-sm text-muted-foreground" aria-live="polite">
        {selected !== null
          ? `${bars[selected].name ?? "ไม่มีหมวด"} • เดือนนี้ ฿${formatBaht(bars[selected].current, { decimals: true })} • ก่อนหน้า ฿${formatBaht(bars[selected].previous, { decimals: true })}`
          : ""}
      </p>
      <svg
        viewBox={`0 0 ${VB_W} ${height}`}
        width="100%"
        role="img"
        aria-label="กราฟเทียบเดือนนี้กับเดือนก่อนแยกตามหมวด"
        className="block select-none"
        onClick={() => setSelected(null)}
      >
        {bars.map((bar, i) => {
          const fill = categoryFillClass(bar.name);
          const currentW = bar.current === 0 ? 0 : Math.max(2, (bar.current / max) * barMaxW);
          const prevW = bar.previous === 0 ? 0 : Math.max(2, (bar.previous / max) * barMaxW);
          const isSelected = selected === i;
          const dimmed = selected !== null && !isSelected;
          return (
            <g key={bar.name ?? "none"} className={dimmed ? "opacity-40" : undefined}>
              <text
                x={0}
                y={i * rowH + rowH / 2}
                dominantBaseline="central"
                fontSize={12.5}
                className={isSelected ? "fill-foreground font-semibold" : "fill-foreground"}
              >
                {truncateLabel(bar.name ?? "ไม่มีหมวด")}
              </text>
              {currentW > 0 ? (
                <rect
                  x={barX}
                  y={i * rowH + 7}
                  width={currentW}
                  height={barH}
                  rx={3}
                  className={`${fill} ${isSelected ? "stroke-accent" : ""}`}
                  strokeWidth={isSelected ? 1.5 : 0}
                />
              ) : null}
              {prevW > 0 ? (
                <rect
                  x={barX}
                  y={i * rowH + 20}
                  width={prevW}
                  height={barH}
                  rx={3}
                  className={`${fill} opacity-40 ${isSelected ? "stroke-accent" : ""}`}
                  strokeWidth={isSelected ? 1.5 : 0}
                />
              ) : null}
              <rect
                x={0}
                y={i * rowH}
                width={VB_W}
                height={rowH}
                fill="transparent"
                className="cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelected(isSelected ? null : i);
                }}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
