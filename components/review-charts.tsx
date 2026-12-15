"use client";

/**
 * กราฟ 3 ตัวบนจอทบทวน (ATLA-859) — SVG เขียนเองทั้งหมด ไม่มี chart library
 * Interaction เบา: แตะแท่ง → เน้น + โชว์ค่าจริง, แตะซ้ำ/แตะพื้นที่ว่าง → ยกเลิก
 * ไม่มีจอใหม่ ไม่มี drill-down ไม่มี navigation
 * Motion (critique เจ้าของ 2026-12-04): bar โตจากฐานตอน mount/สลับเดือน
 * (key={month} remount เล่นซ้ำเอง), readout เน้น-จางตอนแตะ, dim นุ่ม —
 * framer-motion เป็น animation layer ทับ SVG ไม่ใช่ chart library,
 * useReducedMotion → แสดงสถานะสุดท้ายทันทีไม่มี animation
 * ATLA-998 กลุ่ม 2: เข้าจอครั้งแรก = แท่งโตทีละแท่ง stagger ~25ms × 0.3s (รวม ≤ 0.8s,
 * แท่งเยอะ cap delay 0.5s), แกน/label แสดงทันที; สลับเดือนซ้ำ = growIn={false}
 * (เนื้อหาเดือนเข้าชุดสไลด์ของ MonthSlide แทน — ห้าม grow-in ใหม่)
 */
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useState } from "react";
import { formatBaht } from "@/lib/amount";
import { categoryFillClass } from "@/lib/category-visual";
import type { CategoryCompareBar, CategoryExpenseBar } from "@/lib/review";

const VB_W = 360;

const BAR_GROW = { duration: 0.3, ease: "easeOut" as const };
const DIM_FADE = { duration: 0.2, ease: "easeOut" as const };
/** stagger 25ms/แท่ง — แท่งเยอะ (กราฟรายวัน ~30 แท่ง) cap ที่ 0.5s ให้ซีเควนซ์รวมจบ ≤ 0.8s */
const BAR_STAGGER = 0.025;
const BAR_STAGGER_CAP = 0.5;

function truncateLabel(name: string, max = 17): string {
  return name.length > max ? `${name.slice(0, max)}…` : name;
}

/** readout ค่าที่แตะ — เน้นเข้า/จางออก (min-h คงที่ ไม่กระโดด layout) */
function ChartReadout({ text }: { text: string }) {
  return (
    <div className="min-h-5" aria-live="polite">
      <AnimatePresence initial={false} mode="wait">
        {text ? (
          <motion.p
            key={text}
            initial={{ opacity: 0, y: 2 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="tnum text-sm text-muted-foreground"
          >
            {text}
          </motion.p>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

/** รายจ่ายแยกตามหมวด — bar แนวนอน สีตระกูล pill หมวด (lib/category-visual) */
export function CategoryExpenseChart({
  bars,
  growIn = true,
}: {
  bars: CategoryExpenseBar[];
  /** true = แท่ง grow-in stagger (เข้าจอครั้งแรก) · false = แสดงเต็มทันที (สลับเดือนซ้ำ) */
  growIn?: boolean;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const reduce = useReducedMotion();
  const max = Math.max(...bars.map((b) => b.expense));
  const rowH = 42;
  const barH = 20;
  const barX = 138;
  const barMaxW = 154;
  const height = bars.length * rowH;
  return (
    <div className="flex flex-col gap-2">
      <ChartReadout
        text={
          selected !== null
            ? `${bars[selected].name ?? "ไม่มีหมวด"} • ฿${formatBaht(bars[selected].expense, { decimals: true })}`
            : ""
        }
      />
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
            <motion.g
              key={bar.name ?? "none"}
              initial={false}
              animate={{ opacity: dimmed ? 0.4 : 1 }}
              transition={DIM_FADE}
            >
              <text
                x={0}
                y={i * rowH + rowH / 2}
                dominantBaseline="central"
                fontSize={12.5}
                className={isSelected ? "fill-foreground font-semibold" : "fill-foreground"}
              >
                {truncateLabel(bar.name ?? "ไม่มีหมวด")}
              </text>
              <motion.rect
                x={barX}
                y={y}
                width={w}
                height={barH}
                rx={5}
                style={{ originX: 0 }}
                initial={reduce || !growIn ? false : { scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ ...BAR_GROW, delay: Math.min(i * BAR_STAGGER, BAR_STAGGER_CAP) }}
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
            </motion.g>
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
  growIn = true,
}: {
  values: number[];
  month: string;
  growIn?: boolean;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const reduce = useReducedMotion();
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
      <ChartReadout
        text={
          selected !== null
            ? `${selected + 1} ${month} • ฿${formatBaht(values[selected], { decimals: true })}`
            : ""
        }
      />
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
          const dimmed = selected !== null && !isSelected;
          return (
            <motion.rect
              key={i}
              x={x}
              y={baseline - h}
              width={barW}
              height={h}
              rx={2}
              style={{ originY: 1 }}
              initial={reduce || !growIn ? false : { scaleY: 0 }}
              animate={{ scaleY: 1, opacity: dimmed ? 0.4 : 1 }}
              transition={{ ...BAR_GROW, delay: Math.min(i * BAR_STAGGER, BAR_STAGGER_CAP) }}
              className={`fill-accent ${isSelected ? "stroke-accent" : ""}`}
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
export function CategoryCompareChart({
  bars,
  growIn = true,
}: {
  bars: CategoryCompareBar[];
  growIn?: boolean;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const reduce = useReducedMotion();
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
      <ChartReadout
        text={
          selected !== null
            ? `${bars[selected].name ?? "ไม่มีหมวด"} • เดือนนี้ ฿${formatBaht(bars[selected].current, { decimals: true })} • ก่อนหน้า ฿${formatBaht(bars[selected].previous, { decimals: true })}`
            : ""
        }
      />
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
            <motion.g
              key={bar.name ?? "none"}
              initial={false}
              animate={{ opacity: dimmed ? 0.4 : 1 }}
              transition={DIM_FADE}
            >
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
                <motion.rect
                  x={barX}
                  y={i * rowH + 7}
                  width={currentW}
                  height={barH}
                  rx={3}
                  style={{ originX: 0 }}
                  initial={reduce || !growIn ? false : { scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ ...BAR_GROW, delay: Math.min(i * BAR_STAGGER, BAR_STAGGER_CAP) }}
                  className={`${fill} ${isSelected ? "stroke-accent" : ""}`}
                  strokeWidth={isSelected ? 1.5 : 0}
                />
              ) : null}
              {prevW > 0 ? (
                <motion.rect
                  x={barX}
                  y={i * rowH + 20}
                  width={prevW}
                  height={barH}
                  rx={3}
                  style={{ originX: 0 }}
                  initial={reduce || !growIn ? false : { scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ ...BAR_GROW, delay: Math.min(i * BAR_STAGGER, BAR_STAGGER_CAP) + 0.06 }}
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
            </motion.g>
          );
        })}
      </svg>
    </div>
  );
}
