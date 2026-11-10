import Link from "next/link";
import { connection } from "next/server";
import { ArrowRight, ClipboardCheck, ReceiptText, Tags } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { CategoryBarList, TrendChart } from "@/components/charts";
import { TransactionItem } from "@/components/transaction-item";
import { CountUp } from "@/components/motion-primitives";
import {
  currentMonthBangkok,
  getCategoryBreakdown,
  getMonthSummary,
  getMonthlyTrend,
  getRecentTransactions,
  getTopExpenses,
} from "@/lib/dashboard";
import {
  findDuplicatePairs,
  listUncategorizedTransactions,
} from "@/lib/audit";

// วันที่และยอดต้องคำนวณตอน request (Asia/Bangkok) — ไม่ prerender
export const instant = false;

export default async function DashboardPage() {
  await connection();
  const month = currentMonthBangkok();
  const summary = getMonthSummary(month);
  const breakdown = getCategoryBreakdown(month);
  const trend = getMonthlyTrend(month, 6);
  const recent = getRecentTransactions(5);
  const topExpenses = getTopExpenses(month, 5);
  const duplicates = findDuplicatePairs();
  const uncategorized = listUncategorizedTransactions();
  const auditCount = duplicates.length + uncategorized.length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">หน้าแรก</h1>
        <p className="text-sm text-muted-foreground">เดือน {month}</p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Card className="py-3">
          <p className="px-3 text-xs text-muted-foreground">ยอดรับ</p>
          <p className="px-3 pt-1 text-sm font-semibold tabular-nums text-income sm:text-base">
            <CountUp satang={summary.incomeSatang} />
          </p>
        </Card>
        <Card className="py-3">
          <p className="px-3 text-xs text-muted-foreground">ยอดจ่าย</p>
          <p className="px-3 pt-1 text-sm font-semibold tabular-nums text-expense sm:text-base">
            <CountUp satang={summary.expenseSatang} />
          </p>
        </Card>
        <Card className="aurora-surface py-3">
          <p className="px-3 text-xs text-muted-foreground">คงเหลือ</p>
          <p className="px-3 pt-1 text-sm font-semibold tabular-nums sm:text-base">
            <CountUp satang={summary.balanceSatang} />
          </p>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">รายจ่ายตามหมวด</CardTitle>
          <CardDescription>เดือน {month}</CardDescription>
        </CardHeader>
        <CardContent>
          <CategoryBarList rows={breakdown} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">แนวโน้ม 6 เดือน</CardTitle>
          <CardDescription>รายรับ–รายจ่ายรวมต่อเดือน</CardDescription>
        </CardHeader>
        <CardContent>
          <TrendChart data={trend} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div className="space-y-1">
            <CardTitle className="text-base">รายการล่าสุด</CardTitle>
            <CardDescription>5 รายการล่าสุดทั้งหมด</CardDescription>
          </div>
          <Button asChild variant="ghost" size="sm" className="gap-1 text-muted-foreground">
            <Link href="/transactions">
              ทั้งหมด
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </Button>
        </CardHeader>
        <CardContent className="divide-y">
          {recent.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">
              ยังไม่มีรายการ — เริ่มจดได้จากแถบจดด่วนด้านบน
            </p>
          ) : (
            recent.map((t, i) => (
              <TransactionItem key={t.id} transaction={t} index={i} />
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">รายจ่ายสูงสุดเดือนนี้</CardTitle>
          <CardDescription>Top 5 ของเดือน {month}</CardDescription>
        </CardHeader>
        <CardContent className="divide-y">
          {topExpenses.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">
              ยังไม่มีรายจ่ายในเดือนนี้
            </p>
          ) : (
            topExpenses.map((t) => (
              <TransactionItem key={t.id} transaction={t} showDate={false} />
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div className="space-y-1">
            <CardTitle className="text-base">ตรวจสอบ (Audit)</CardTitle>
            <CardDescription>
              {auditCount === 0
                ? "ไม่พบจุดที่ควรตรวจ"
                : `มี ${auditCount} จุดที่ควรตรวจ (ซ้ำ ${duplicates.length}, หมวดตกหล่น ${uncategorized.length})`}
            </CardDescription>
          </div>
          <Button asChild variant="outline" size="sm" className="gap-1">
            <Link href="/audit">
              <ClipboardCheck className="size-3.5" aria-hidden />
              เปิด
            </Link>
          </Button>
        </CardHeader>
      </Card>

      <Card>
        <CardContent className="flex flex-wrap gap-2 pt-6">
          <Button asChild variant="outline" className="h-11 w-full text-base sm:w-auto">
            <Link href="/transactions">
              <ReceiptText className="size-4" aria-hidden />
              ดูรายการทั้งหมด
            </Link>
          </Button>
          <Button asChild variant="outline" className="h-11 w-full text-base sm:w-auto">
            <Link href="/categories">
              <Tags className="size-4" aria-hidden />
              จัดการหมวด
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
