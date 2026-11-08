import Link from "next/link";
import { connection } from "next/server";
import { Tags, PenLine } from "lucide-react";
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
            จดด่วน (พิมพ์บรรทัดเดียวบันทึกทันที) จะเปิดใช้ใน stage ถัดไป
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild className="h-11 w-full text-base sm:w-auto">
            <Link href="/categories">
              <Tags className="size-4" aria-hidden />
              จัดการหมวดหมู่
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
