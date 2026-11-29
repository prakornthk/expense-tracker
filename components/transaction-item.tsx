"use client";

import { motion, useReducedMotion } from "framer-motion";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatThb } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { TransactionWithCategory } from "@/lib/types";

/**
 * แถวรายการแบบอ่านอย่างเดียว — ใช้ใน dashboard/audit/review
 * ไหลเข้าลิสต์ตอน mount (motion กลุ่ม ก), สีรายรับเขียว/รายจ่ายแดงตายตัว
 */
export function TransactionItem({
  transaction,
  showDate = true,
  index = 0,
}: {
  transaction: TransactionWithCategory;
  showDate?: boolean;
  index?: number;
}) {
  const reduceMotion = useReducedMotion();
  const income = transaction.type === "income";
  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: "easeOut", delay: Math.min(index * 0.05, 0.3) }}
      className="flex items-center justify-between gap-3 py-2"
    >
      <div className="flex min-w-0 items-center gap-2">
        <span
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-full",
            income ? "income-tint" : "expense-tint"
          )}
        >
          {income ? (
            <ArrowDownLeft className="size-4" aria-hidden />
          ) : (
            <ArrowUpRight className="size-4" aria-hidden />
          )}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">
            {transaction.note ?? "ไม่มีโน้ต"}
          </p>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            {transaction.category_name ? (
              <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">
                {transaction.category_name}
              </Badge>
            ) : (
              <Badge variant="outline" className="h-4 px-1.5 text-[10px]">
                ควรจัดหมวด
              </Badge>
            )}
            {showDate ? <span>{transaction.date}</span> : null}
          </div>
        </div>
      </div>
      <span
        className={cn(
          "shrink-0 text-sm font-medium tabular-nums",
          income ? "text-income" : "text-expense"
        )}
      >
        {income ? "+" : "−"}
        {formatThb(transaction.amount)}
      </span>
    </motion.div>
  );
}
