import Link from "next/link";
import { connection } from "next/server";
import { ArrowRight, CalendarRange } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TransactionItem } from "@/components/transaction-item";
import {
  findDuplicatePairs,
  listUncategorizedTransactions,
} from "@/lib/audit";
import { formatThb } from "@/lib/format";

// ผล audit ต้องมาจากข้อมูลปัจจุบันตอน request — ไม่ prerender
export const instant = false;

export default async function AuditPage() {
  await connection();
  const duplicates = findDuplicatePairs();
  const uncategorized = listUncategorizedTransactions();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">ตรวจสอบ</h1>
        <Button asChild variant="outline" size="sm" className="gap-1">
          <Link href="/review">
            <CalendarRange className="size-3.5" aria-hidden />
            ทบทวนรายเดือน
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">รายการซ้ำ</CardTitle>
          <CardDescription>
            จำนวนเงินใกล้กัน + วันที่ห่างกันไม่เกิน 2 วัน + โน้ตคล้ายกัน
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {duplicates.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">
              ไม่พบรายการซ้ำ
            </p>
          ) : (
            duplicates.map((pair) => (
              <div
                key={`${pair.a.id}-${pair.b.id}`}
                className="rounded-lg border p-2"
              >
                <div className="flex flex-wrap items-center gap-1.5 pb-1">
                  <Badge variant="destructive">ซ้ำ?</Badge>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    ห่างกัน {pair.dateDiffDays} วัน · ต่างกัน{" "}
                    {formatThb(pair.amountDiffSatang)} · โน้ตคล้าย{" "}
                    {Math.round(pair.noteSimilarity * 100)}%
                  </span>
                </div>
                <div className="divide-y">
                  <TransactionItem transaction={pair.a} />
                  <TransactionItem transaction={pair.b} />
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">ควรจัดหมวด</CardTitle>
          <CardDescription>
            รายการที่ไม่มีหมวด หรือตกหมวด &ldquo;อื่นๆ&rdquo;
          </CardDescription>
        </CardHeader>
        <CardContent className="divide-y">
          {uncategorized.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">
              ทุกรายการมีหมวดเรียบร้อย
            </p>
          ) : (
            uncategorized.map((t) => (
              <TransactionItem key={t.id} transaction={t} />
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-6">
          <Button asChild variant="ghost" size="sm" className="gap-1 text-muted-foreground">
            <Link href="/transactions?uncategorized=1">
              ไปจัดหมวดในหน้ารายการ
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
