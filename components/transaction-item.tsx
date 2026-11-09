import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatThb } from "@/lib/format";
import type { TransactionWithCategory } from "@/lib/types";

/** แถวรายการแบบอ่านอย่างเดียว (server component) — ใช้ใน dashboard/audit/review */
export function TransactionItem({
  transaction,
  showDate = true,
}: {
  transaction: TransactionWithCategory;
  showDate?: boolean;
}) {
  const income = transaction.type === "income";
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <div className="flex min-w-0 items-center gap-2">
        <span
          className={`flex size-8 shrink-0 items-center justify-center rounded-full ${
            income ? "bg-secondary" : "bg-muted"
          }`}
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
              <span>ไม่มีหมวด</span>
            )}
            {showDate ? <span>{transaction.date}</span> : null}
          </div>
        </div>
      </div>
      <span className="shrink-0 text-sm font-medium tabular-nums">
        {income ? "+" : "−"}
        {formatThb(transaction.amount)}
      </span>
    </div>
  );
}
