import { splitBahtCompact } from "@/lib/amount";
import { cn } from "@/lib/utils";

/**
 * จำนวนเงิน THB — ฿ จางกว่าตัวเลข, ทศนิยมจางกว่าส่วนเต็ม, tabular-nums
 * ตัวเลขเป็นพระเอกของจอ (กติกางานช่าง W2)
 * ยอด ≥ 1 ล้าน ย่อเป็นหน่วย ล้าน/พันล้าน — กัน hero ล้น card (ATLA-822 polish)
 */
export function AmountDisplay({
  value,
  className,
}: {
  value: number;
  className?: string;
}) {
  const { num, unit } = splitBahtCompact(value);
  const dot = num.indexOf(".");
  const intPart = dot === -1 ? num : num.slice(0, dot);
  const decPart = dot === -1 ? "" : num.slice(dot);
  return (
    <span className={cn("tnum font-bold tracking-tight", className)}>
      <span className="amount-symbol">฿</span>
      <span>{intPart}</span>
      {decPart ? <span className="text-muted-foreground">{decPart}</span> : null}
      {unit ? <span className="text-muted-foreground">{unit}</span> : null}
    </span>
  );
}
