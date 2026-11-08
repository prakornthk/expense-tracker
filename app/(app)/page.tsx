import Link from "next/link";
import { connection } from "next/server";
import { Tags, ReceiptText, PenLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { todayBangkok } from "@/lib/datetime";

// วันที่ต้องคำนวณตอน request (Asia/Bangkok) — ไม่ prerender
export const instant = false;

export default async function HomePage() {
  await connection();
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">หน้าแรก</h1>
      <p className="text-sm text-muted-foreground">
        วันที่วันนี้ (Asia/Bangkok): {todayBangkok()}
      </p>
      <Card>
        <CardHeader>
          <CardTitle>จดรายการ</CardTitle>
          <CardDescription>
            พิมพ์บรรทัดเดียวในแถบจดด่วนด้านบน เช่น <code>60 กาแฟ</code> แล้วกด
            Enter — บันทึกทันที หรือกดปุ่มฟอร์มเต็มเพื่อแก้วันที่/ประเภท/หมวดก่อนบันทึก
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button asChild className="h-11 w-full text-base sm:w-auto">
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
      <Card>
        <CardHeader>
          <CardTitle>Dashboard + Audit</CardTitle>
          <CardDescription>
            ภาพรวมรายเดือน, breakdown หมวด, audit — มาใน stage ถัดไป
          </CardDescription>
        </CardHeader>
        <CardContent className="flex items-center gap-2 text-sm text-muted-foreground">
          <PenLine className="size-4" aria-hidden />
          อยู่ระหว่างพัฒนา
        </CardContent>
      </Card>
    </div>
  );
}
