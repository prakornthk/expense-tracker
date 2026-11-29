import Link from "next/link";
import { connection } from "next/server";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CategoryBarList } from "@/components/charts";
import { TransactionItem } from "@/components/transaction-item";
import { addMonths, currentMonthBangkok } from "@/lib/dashboard";
import { getMonthlyReview } from "@/lib/audit";
import { formatThb } from "@/lib/format";

// ผลทบทวนต้องคำนวณตอน request (เดือนปัจจุบันตาม Asia/Bangkok) — ไม่ prerender
export const instant = false;

function parseMonth(raw: string | string[] | undefined): string {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return value && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) ? value : currentMonthBangkok();
}

function Delta({ value, prevMonth }: { value: number; prevMonth: string }) {
  if (value === 0) {
    return <span className="text-xs text-muted-foreground">เท่ากับเดือนก่อน</span>;
  }
  const sign = value > 0 ? "+" : "−";
  return (
    <span className="text-xs tabular-nums text-muted-foreground">
      {sign}
      {formatThb(Math.abs(value))} <span className="font-normal">เทียบ {prevMonth}</span>
    </span>
  );
}

export default async function ReviewPage({
  searchParams,
}: PageProps<"/review">) {
  await connection();
  const { month: rawMonth } = await searchParams;
  const month = parseMonth(rawMonth);
  const review = getMonthlyReview(month);
  const prevMonth = review.prevMonth;
  const nextMonth = addMonths(month, 1);
  const isCurrent = month === currentMonthBangkok();

  const deltas = {
    incomeSatang: review.summary.incomeSatang - review.prevSummary.incomeSatang,
    expenseSatang: review.summary.expenseSatang - review.prevSummary.expenseSatang,
    balanceSatang: review.summary.balanceSatang - review.prevSummary.balanceSatang,
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <Button asChild variant="outline" size="sm" className="tabular-nums">
          <Link href={`/review?month=${prevMonth}`} aria-label="เดือนก่อนหน้า">
            ← {prevMonth}
          </Link>
        </Button>
        <h1 className="text-base font-semibold">ทบทวน {month}</h1>
        {isCurrent ? (
          <Button variant="outline" size="sm" disabled className="tabular-nums">
            {nextMonth} →
          </Button>
        ) : (
          <Button asChild variant="outline" size="sm" className="tabular-nums">
            <Link href={`/review?month=${nextMonth}`} aria-label="เดือนถัดไป">
              {nextMonth} →
            </Link>
          </Button>
        )}
      </div>

      <div className="space-y-2">
        <Card className="py-3">
          <div className="flex items-baseline justify-between px-3">
            <p className="text-xs text-muted-foreground">ยอดรับ</p>
            <p className="text-sm font-semibold tabular-nums sm:text-base">
              {formatThb(review.summary.incomeSatang)}
            </p>
          </div>
          <div className="px-3 pt-1">
            <Delta value={deltas.incomeSatang} prevMonth={prevMonth} />
          </div>
        </Card>
        <Card className="py-3">
          <div className="flex items-baseline justify-between px-3">
            <p className="text-xs text-muted-foreground">ยอดจ่าย</p>
            <p className="text-sm font-semibold tabular-nums sm:text-base">
              {formatThb(review.summary.expenseSatang)}
            </p>
          </div>
          <div className="px-3 pt-1">
            <Delta value={deltas.expenseSatang} prevMonth={prevMonth} />
          </div>
        </Card>
        <Card className="py-3">
          <div className="flex items-baseline justify-between px-3">
            <p className="text-xs text-muted-foreground">คงเหลือ (รับ − จ่าย)</p>
            <p className="text-sm font-semibold tabular-nums sm:text-base">
              {formatThb(review.summary.balanceSatang)}
            </p>
          </div>
          <div className="px-3 pt-1">
            <Delta value={deltas.balanceSatang} prevMonth={prevMonth} />
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">รายจ่ายตามหมวด</CardTitle>
          <CardDescription>เทียบกับ {prevMonth} (ตัวเลขในวงเล็บ)</CardDescription>
        </CardHeader>
        <CardContent>
          <CategoryBarList rows={review.breakdown} compareRows={review.prevBreakdown} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">จุดที่ควรตรวจ</CardTitle>
          <CardDescription>
            {review.duplicates.length + review.uncategorized.length === 0
              ? "ไม่พบจุดที่ควรตรวจในเดือนนี้"
              : `พบ ${review.duplicates.length + review.uncategorized.length} จุด`}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {review.duplicates.length === 0 && review.uncategorized.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">
              เดือนนี้ผ่านหมด — ไม่มีรายการซ้ำ และทุกรายการมีหมวด
            </p>
          ) : (
            <>
              {review.duplicates.length > 0 ? (
                <div className="space-y-2">
                  <p className="text-sm font-medium">
                    รายการซ้ำ <Badge variant="destructive">{review.duplicates.length}</Badge>
                  </p>
                  {review.duplicates.map((pair) => (
                    <div key={`${pair.a.id}-${pair.b.id}`} className="rounded-lg border p-2">
                      <div className="flex flex-wrap items-center gap-1.5 pb-1">
                        <Badge variant="destructive">ซ้ำ?</Badge>
                        <span className="text-xs text-muted-foreground tabular-nums">
                          ห่างกัน {pair.dateDiffDays} วัน · ต่างกัน{" "}
                          {formatThb(pair.amountDiffSatang)}
                        </span>
                      </div>
                      <div className="divide-y">
                        <TransactionItem transaction={pair.a} />
                        <TransactionItem transaction={pair.b} />
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
              {review.uncategorized.length > 0 ? (
                <div className="space-y-2">
                  <p className="text-sm font-medium">
                    ควรจัดหมวด <Badge variant="secondary">{review.uncategorized.length}</Badge>
                  </p>
                  <div className="divide-y">
                    {review.uncategorized.map((t) => (
                      <TransactionItem key={t.id} transaction={t} />
                    ))}
                  </div>
                </div>
              ) : null}
              <Button asChild variant="ghost" size="sm" className="gap-1 text-muted-foreground">
                <Link href="/transactions?uncategorized=1">
                  ไปแก้รายการ
                  <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              </Button>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
