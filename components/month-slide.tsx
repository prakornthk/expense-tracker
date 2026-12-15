"use client";

/**
 * สไลด์เลื่อนเดือน ◀▶ (ATLA-998 กลุ่ม 1) — pill สวิตช์เดือน + wrapper เนื้อหาที่ผูกเดือน
 * ▶: เนื้อหาเก่าสไลด์ออกซ้าย ใหม่เข้าจากขวา · ◀ ทิศกลับ — 0.3s ease-out, ป้างเดือน morph 0.22s
 * กดรัว: popLayout ให้ชุดล่าสุดเข้าทันที ชุดเก่าไล่ออก — จบที่เดือนล่าสุดที่กดเสมอ
 * prefers-reduced-motion: สลับทันที ไม่มีสไลด์ — เดือน/ข้อมูลแสดงถูกต้อง ไม่ค้างเดือนเก่า
 */
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { monthLabel } from "@/lib/datetime";

export type MonthDirection = 1 | -1;

const SLIDE = { duration: 0.3, ease: "easeOut" as const };
const MORPH = { duration: 0.22, ease: "easeOut" as const };
const SLIDE_OFFSET = 36;
const LABEL_OFFSET = 10;

export function MonthSwitcher({
  month,
  direction,
  onChange,
}: {
  month: string;
  direction: MonthDirection;
  onChange: (delta: number) => void;
}) {
  const reduce = useReducedMotion();
  return (
    <div className="flex items-center justify-between rounded-full border hairline bg-card px-2 py-2 shadow-sm">
      <button
        type="button"
        aria-label="เดือนก่อนหน้า"
        onClick={() => onChange(-1)}
        className="flex size-11 items-center justify-center rounded-full text-foreground transition-transform active:scale-95"
      >
        <ChevronLeft className="size-5" strokeWidth={1.75} />
      </button>
      <div className="relative flex min-w-32 justify-center">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.p
            key={month}
            initial={reduce ? false : { opacity: 0, x: LABEL_OFFSET * direction }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduce ? undefined : { opacity: 0, x: -LABEL_OFFSET * direction }}
            transition={MORPH}
            className="text-lg font-bold"
          >
            {monthLabel(month)}
          </motion.p>
        </AnimatePresence>
      </div>
      <button
        type="button"
        aria-label="เดือนถัดไป"
        onClick={() => onChange(1)}
        className="flex size-11 items-center justify-center rounded-full text-foreground transition-transform active:scale-95"
      >
        <ChevronRight className="size-5" strokeWidth={1.75} />
      </button>
    </div>
  );
}

/** เนื้อหาผูกเดือน — สลับเดือนเล่นสไลด์ตามทิศปุ่มล่าสุด (mount แรกไม่เล่น เข้าจอเงียบ ๆ) */
export function MonthSlide({
  monthKey,
  direction,
  children,
}: {
  monthKey: string;
  direction: MonthDirection;
  children: ReactNode;
}) {
  const reduce = useReducedMotion();
  return (
    <div className="relative">
      <AnimatePresence initial={false} mode="popLayout">
        <motion.div
          key={monthKey}
          className="flex w-full flex-col gap-4"
          initial={reduce ? false : { opacity: 0, x: SLIDE_OFFSET * direction }}
          animate={{ opacity: 1, x: 0 }}
          exit={reduce ? undefined : { opacity: 0, x: -SLIDE_OFFSET * direction }}
          transition={SLIDE}
        >
          {children}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
