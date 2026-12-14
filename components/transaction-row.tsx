"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Trash2 } from "lucide-react";
import { formatBaht } from "@/lib/amount";
import { categoryVisual } from "@/lib/category-visual";
import type { TransactionWithCategory } from "@/lib/local-store";

/** เวลาบันทึก HH:mm ตาม Asia/Bangkok (จาก created_at ISO) */
export function createdAtTime(created_at: string): string {
  const date = new Date(created_at);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("th-TH", {
    timeZone: "Asia/Bangkok",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

/** แถวรายการ — ไอคอนหมวดวงกลม + ชื่อ + chip หมวด + เวลา + ยอด (W2)
 *  hidePill: ซ่อน chip หมวด (ใช้ในการ์ดคู่รายการซ้ำของจอทบทวน — หัวการ์ดสรุปหมวดให้แล้ว)
 *  onDelete: โชว์ปุ่มลบท้ายแถว (จอรายการ — ATLA-998 กลุ่ม 3); ไม่ส่ง = แถวอ่านอย่างเดียว (จอทบทวน) */
export function TransactionRow({
  tx,
  index = 0,
  onOpen,
  onDelete,
  hidePill = false,
}: {
  tx: TransactionWithCategory;
  index?: number;
  onOpen: (tx: TransactionWithCategory) => void;
  onDelete?: (tx: TransactionWithCategory) => void;
  hidePill?: boolean;
}) {
  const visual = categoryVisual(tx.category_name, tx.type);
  const Icon = visual.icon;
  const reduce = useReducedMotion();
  const income = tx.type === "income";
  const rowName = tx.note ?? (income ? "รายรับ" : "รายจ่าย");
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, delay: Math.min(index * 0.03, 0.3) }}
      className="flex w-full items-center"
    >
      <button
        type="button"
        onClick={() => onOpen(tx)}
        className="flex min-w-0 flex-1 items-center gap-3.5 px-4 py-3.5 text-left"
      >
        <span className={`flex size-11 shrink-0 items-center justify-center rounded-full ${visual.chipClass}`}>
          <Icon className="size-5" strokeWidth={1.75} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex min-w-0 items-center gap-2">
            <span className="truncate text-base font-bold">{rowName}</span>
            {tx.category_name && !hidePill ? (
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${visual.pillClass}`}>
                {tx.category_name}
              </span>
            ) : null}
          </span>
          <span className="tnum text-sm text-muted-foreground">{createdAtTime(tx.created_at)}</span>
        </span>
        <span className={`tnum shrink-0 text-base font-bold ${income ? "text-income" : ""}`}>
          {income ? "+" : "−"} ฿{formatBaht(tx.amount, { decimals: true })}
        </span>
      </button>
      {onDelete ? (
        <button
          type="button"
          onClick={() => onDelete(tx)}
          aria-label={`ลบ${rowName}`}
          className="mr-3 flex size-10 shrink-0 items-center justify-center rounded-full text-destructive transition-transform active:scale-95"
        >
          <Trash2 className="size-4" strokeWidth={1.75} />
        </button>
      ) : null}
    </motion.div>
  );
}
