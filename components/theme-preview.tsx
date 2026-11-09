"use client";

import { useState, useSyncExternalStore } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ClipboardCheck,
  Home,
  Moon,
  Plus,
  ReceiptText,
  Sun,
  Tags,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { CategoryBarList } from "@/components/charts";
import { formatThb } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { CategoryBreakdownRow } from "@/lib/dashboard";
import type { TransactionType } from "@/lib/types";

type PaletteId = "saas" | "terminal" | "aurora" | "aurora-neon" | "neon";
type Mode = "light" | "dark";

const PALETTES: { id: PaletteId; name: string; swatch: string }[] = [
  { id: "saas", name: "Sleek SaaS", swatch: "oklch(0.53 0.23 285)" },
  { id: "terminal", name: "Terminal", swatch: "oklch(0.78 0.15 85)" },
  {
    id: "aurora",
    name: "Aurora",
    swatch: "linear-gradient(135deg, oklch(0.55 0.18 300), oklch(0.6 0.14 172))",
  },
  {
    id: "aurora-neon",
    name: "Aurora Neon",
    swatch:
      "linear-gradient(135deg, oklch(0.55 0.18 300), oklch(0.6 0.14 172)), radial-gradient(circle, oklch(0.75 0.15 200 / 0.6), transparent 70%)",
  },
  { id: "neon", name: "Neon dark", swatch: "oklch(0.67 0.25 345)" },
];

// ข้อมูลตัวอย่าง (mock) — ไม่ต่อฐานข้อมูลจริง
const MOCK_SUMMARY = { income: 3545000, expense: 2719000, balance: 826000 };

const MOCK_CATEGORIES: CategoryBreakdownRow[] = [
  { category_id: 4, category_name: "ช้อปปิ้ง", expenseSatang: 123000 },
  { category_id: 3, category_name: "บิล/ค่าสาธารณูปโภค", expenseSatang: 70000 },
  { category_id: 1, category_name: "อาหาร/เครื่องดื่ม", expenseSatang: 48500 },
  { category_id: 2, category_name: "เดินทาง", expenseSatang: 12000 },
  { category_id: 8, category_name: "อื่นๆ", expenseSatang: 15400 },
];

const MOCK_RECENT = [
  { type: "expense" as TransactionType, note: "ซื้อของเข้าบ้าน", category: "ช้อปปิ้ง", date: "2026-11-08", amount: 123000 },
  { type: "income" as TransactionType, note: "เงินเดือน", category: "ไม่มีหมวด", date: "2026-11-05", amount: 3500000 },
  { type: "expense" as TransactionType, note: "ค่าเน็ตบ้าน", category: "บิล/ค่าสาธารณูปโภค", date: "2026-11-04", amount: 70000 },
  { type: "expense" as TransactionType, note: "60 กาแฟ", category: "อาหาร/เครื่องดื่ม", date: "2026-11-03", amount: 6000 },
  { type: "income" as TransactionType, note: "ขายของมือสอง", category: "ไม่มีหมวด", date: "2026-11-02", amount: 45000 },
];

const NAV_ITEMS = [
  { icon: Home, label: "หน้าแรก", active: true },
  { icon: ReceiptText, label: "รายการ", active: false },
  { icon: ClipboardCheck, label: "ตรวจสอบ", active: false },
  { icon: Tags, label: "หมวด", active: false },
];

/**
 * หน้าตัวอย่าง 4 พาเลตต์สายเทค (ATLA-601 รอบสอง) — สลับพาเลตต์/โหมดได้ทันที
 * สีทับด้วย CSS vars บน wrapper ([data-theme-scope]) ไม่กระทบแอปจริง
 */
function subscribePrefersDark(onChange: () => void) {
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

export function ThemePreview() {
  const [palette, setPalette] = useState<PaletteId>("saas");
  const [modeOverride, setModeOverride] = useState<Mode | null>(null);

  // default ตามระบบมือถือ (server snapshot = dark โหมดพระเอก) — ผู้ใช้สลับทับได้
  const systemDark = useSyncExternalStore(
    subscribePrefersDark,
    () => window.matchMedia("(prefers-color-scheme: dark)").matches,
    () => true
  );
  const mode: Mode = modeOverride ?? (systemDark ? "dark" : "light");
  const setMode = (m: Mode) => setModeOverride(m);
  const isAurora = palette === "aurora" || palette === "aurora-neon";
  const auroraNeon = palette === "aurora-neon";

  return (
    <div
      data-theme-scope
      data-palette={palette}
      className={cn(
        "min-h-dvh bg-background text-foreground",
        mode === "dark" && "dark"
      )}
    >
      <div className="mx-auto w-full max-w-2xl px-4 pb-40 pt-4">
        <div className="mb-1 flex items-center justify-between">
          <h1 className="text-lg font-semibold">ตัวอย่างสี 5 พาเลตต์สายเทค</h1>
          <p className="text-xs text-muted-foreground">ATLA-601 · รอบสอง</p>
        </div>
        <p className="mb-4 rounded-md border border-dashed px-3 py-2 text-xs text-muted-foreground">
          หน้านี้เป็นตัวอย่างเพื่อการตัดสินใจเท่านั้น — ยังไม่ใช่สีจริงของแอป
          ข้อมูลทั้งหมดเป็นข้อมูลตัวอย่าง รายรับเขียวโทน tech / รายจ่ายแดง-ส้ม
          muted แยกออกจาก accent ชัดทุกพาเลตต์
        </p>

        {/* โหมด light/dark */}
        <Card className="mb-4">
          <CardContent className="flex items-center justify-between gap-3 pt-6">
            <p className="text-sm font-medium">โหมด</p>
            <div className="flex rounded-lg border p-0.5">
              {(
                [
                  { id: "light", icon: Sun, label: "สว่าง" },
                  { id: "dark", icon: Moon, label: "มืด" },
                ] as const
              ).map(({ id, icon: Icon, label }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={mode === id}
                  onClick={() => setMode(id)}
                  className={cn(
                    "flex h-11 min-w-24 items-center justify-center gap-1.5 rounded-md text-sm font-medium transition-colors",
                    mode === id
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground"
                  )}
                >
                  <Icon className="size-4" aria-hidden />
                  {label}
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* แถบเมนูบน (ตัวอย่าง) */}
        <Card className="mb-4">
          <CardHeader>
            <CardTitle className="text-base">แถบเมนูบน</CardTitle>
            <CardDescription>ตัวอย่างจากแอปจริง</CardDescription>
          </CardHeader>
          <CardContent>
            <nav className="flex flex-wrap items-center gap-1" aria-label="ตัวอย่างเมนูหลัก">
              {NAV_ITEMS.map(({ icon: Icon, label, active }) => (
                <span
                  key={label}
                  className={cn(
                    "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium",
                    active
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground"
                  )}
                >
                  <Icon className="size-4" aria-hidden />
                  {label}
                </span>
              ))}
            </nav>
          </CardContent>
        </Card>

        {/* ยอดรวม dashboard */}
        <div className="mb-4 grid grid-cols-3 gap-2">
          <Card className="py-3">
            <p className="px-3 text-xs text-muted-foreground">ยอดรับ</p>
            <p
              className={cn(
                "px-3 pt-1 text-sm font-semibold tabular-nums sm:text-base",
                auroraNeon && "money-glow"
              )}
              style={{ color: "var(--income)" }}
            >
              {formatThb(MOCK_SUMMARY.income)}
            </p>
          </Card>
          <Card className="py-3">
            <p className="px-3 text-xs text-muted-foreground">ยอดจ่าย</p>
            <p
              className={cn(
                "px-3 pt-1 text-sm font-semibold tabular-nums sm:text-base",
                auroraNeon && "money-glow"
              )}
              style={{ color: "var(--expense)" }}
            >
              {formatThb(MOCK_SUMMARY.expense)}
            </p>
          </Card>
          <Card
            className={cn(
              "py-3",
              isAurora && "aurora-surface",
              auroraNeon && "neon-glow",
              palette === "neon" && "neon-glow"
            )}
          >
            <p className="px-3 text-xs text-muted-foreground">คงเหลือ</p>
            <p
              className={cn(
                "px-3 pt-1 text-sm font-semibold tabular-nums sm:text-base",
                auroraNeon && "money-glow"
              )}
            >
              {formatThb(MOCK_SUMMARY.balance)}
            </p>
          </Card>
        </div>

        {/* แถบจดด่วน (ตัวอย่าง) */}
        <Card className="mb-4">
          <CardHeader>
            <CardTitle className="text-base">แถบจดด่วน</CardTitle>
            <CardDescription>พิมพ์ `60 กาแฟ` จบบรรทัดเดียว (ตัวอย่าง)</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <div className="h-11 flex-1 rounded-lg border bg-background px-3 text-sm leading-[2.75rem] text-muted-foreground">
                60 กาแฟ
              </div>
              <div className="flex rounded-lg border p-0.5">
                <span className="flex h-11 items-center gap-1 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground">
                  <ArrowUpRight className="size-4" aria-hidden />
                  จ่าย
                </span>
                <span className="flex h-11 items-center gap-1 rounded-md px-3 text-sm text-muted-foreground">
                  <ArrowDownLeft className="size-4" aria-hidden />
                  รับ
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* รายจ่ายตามหมวด */}
        <Card className="mb-4">
          <CardHeader>
            <CardTitle className="text-base">รายจ่ายตามหมวด</CardTitle>
            <CardDescription>แท่งใช้สี chart ของพาเลตต์</CardDescription>
          </CardHeader>
          <CardContent>
            <CategoryBarList rows={MOCK_CATEGORIES} />
          </CardContent>
        </Card>

        {/* รายการล่าสุด */}
        <Card className="mb-4">
          <CardHeader>
            <CardTitle className="text-base">รายการล่าสุด</CardTitle>
            <CardDescription>รายรับเขียว / รายจ่ายแดง ตายตัวทุกพาเลตต์</CardDescription>
          </CardHeader>
          <CardContent className="divide-y">
            {MOCK_RECENT.map((t) => {
              const income = t.type === "income";
              return (
                <div key={t.date + t.note} className="flex items-center justify-between gap-3 py-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="flex size-8 shrink-0 items-center justify-center rounded-full"
                      style={{
                        color: income ? "var(--income)" : "var(--expense)",
                        backgroundColor: income
                          ? "color-mix(in oklch, var(--income) 12%, transparent)"
                          : "color-mix(in oklch, var(--expense) 12%, transparent)",
                      }}
                    >
                      {income ? (
                        <ArrowDownLeft className="size-4" aria-hidden />
                      ) : (
                        <ArrowUpRight className="size-4" aria-hidden />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{t.note}</p>
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">
                          {t.category}
                        </Badge>
                        <span>{t.date}</span>
                      </div>
                    </div>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 text-sm font-medium tabular-nums",
                      auroraNeon && "money-glow"
                    )}
                    style={{ color: income ? "var(--income)" : "var(--expense)" }}
                  >
                    {income ? "+" : "−"}
                    {formatThb(t.amount)}
                  </span>
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* ปุ่มหลักทุกแบบ */}
        <Card className="mb-4">
          <CardHeader>
            <CardTitle className="text-base">ปุ่มหลัก</CardTitle>
            <CardDescription>default / secondary / outline / destructive</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button
              className={cn(
                "h-11 flex-1 text-base",
                isAurora && "aurora-surface",
                (auroraNeon || palette === "neon") && "neon-glow"
              )}
            >
              บันทึกรายการ
            </Button>
            <Button variant="secondary" className="h-11 flex-1 text-base">
              รอง
            </Button>
            <Button variant="outline" className="h-11 flex-1 text-base">
              เส้น
            </Button>
            <Button variant="destructive" className="h-11 flex-1 text-base">
              ลบ
            </Button>
          </CardContent>
        </Card>

        {/* เมนูล่าง + FAB (แผน v1.1) */}
        <Card className="mb-4">
          <CardHeader>
            <CardTitle className="text-base">เมนูล่าง + ปุ่ม FAB (แผน v1.1)</CardTitle>
            <CardDescription>ตัวอย่างว่า accent จะอยู่ตรงไหนบนจอมือถือ</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-hidden rounded-xl border">
              <div className="flex items-center justify-between border-b bg-card px-2 py-2">
                {NAV_ITEMS.map(({ icon: Icon, label, active }) => (
                  <span
                    key={label}
                    className={cn(
                      "flex flex-col items-center gap-0.5 px-3 py-1 text-[10px] font-medium",
                      active ? "text-primary" : "text-muted-foreground"
                    )}
                  >
                    <Icon className="size-5" aria-hidden />
                    {label}
                  </span>
                ))}
              </div>
              <div className="relative flex h-20 items-center justify-end bg-background px-4">
                <span
                  className={cn(
                    "flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg",
                    isAurora && "aurora-surface",
                    (auroraNeon || palette === "neon") && "neon-glow"
                  )}
                >
                  <Plus className="size-6" aria-hidden />
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* แถบควบคุมจริง: สลับพาเลตต์ + โหมด — นิ้วโป้งเดียวถึง */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 backdrop-blur pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex w-full max-w-2xl items-center gap-2 px-4 py-3">
          <div className="grid flex-1 grid-cols-5 gap-1.5">
            {PALETTES.map(({ id, name, swatch }) => (
              <button
                key={id}
                type="button"
                aria-pressed={palette === id}
                onClick={() => setPalette(id)}
                className={cn(
                  "flex h-14 flex-col items-center justify-center gap-0.5 rounded-lg border px-0.5 text-[10px] font-medium leading-tight transition-colors",
                  palette === id
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border text-muted-foreground"
                )}
              >
                <span
                  className="size-4 rounded-full border border-border"
                  style={{ backgroundColor: swatch }}
                  aria-hidden
                />
                {name}
              </button>
            ))}
          </div>
          <button
            type="button"
            aria-label={mode === "light" ? "สลับเป็นโหมดมืด" : "สลับเป็นโหมดสว่าง"}
            onClick={() => setMode(mode === "light" ? "dark" : "light")}
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-border text-muted-foreground"
          >
            {mode === "light" ? (
              <Moon className="size-5" aria-hidden />
            ) : (
              <Sun className="size-5" aria-hidden />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
