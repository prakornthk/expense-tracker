import { formatBaht } from "@/lib/amount";
import { cn } from "@/lib/utils";

/**
 * จำนวนเงิน THB — ฿ จางกว่าตัวเลข, ทศนิยมจางกว่าส่วนเต็ม, tabular-nums
 * ตัวเลขเป็นพระเอกของจอ (กติกางานช่าง W2)
 */
export function AmountDisplay({
  value,
  className,
}: {
  value: number;
  className?: string;
}) {
  const [intPart, decPart] = formatBaht(value, { decimals: true }).split(".");
  return (
    <span className={cn("tnum font-bold tracking-tight", className)}>
      <span className="amount-symbol">฿</span>
      <span>{intPart}</span>
      <span className="text-muted-foreground">.{decPart}</span>
    </span>
  );
}
