"use client";

import { BatteryCharging, ClipboardCheck, Database, List, PencilLine } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "จด", Icon: PencilLine },
  { href: "/list", label: "รายการ", Icon: List },
  { href: "/review", label: "ทบทวน", Icon: ClipboardCheck },
  { href: "/data", label: "ข้อมูล", Icon: Database },
  { href: "/ev", label: "EV", Icon: BatteryCharging },
] as const;

function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

/**
 * บาร์นำทางหลักตัวเดียวของแอป (ATLA-887) — ซ่อนบนจอ onboarding (ไม่อยู่ใน nav)
 * และ edit (จอละเอียด มีปุ่มปิด/บันทึก fixed ของตัวเอง)
 */
export function BottomNav() {
  const pathname = usePathname();
  if (pathname === "/onboarding" || pathname.startsWith("/edit")) return null;

  return (
    <nav
      aria-label="เมนูหลัก"
      className="bottom-nav fixed inset-x-0 bottom-0 z-40 border-t hairline bg-background/85 backdrop-blur-md"
    >
      <div className="mx-auto flex w-full max-w-md items-stretch justify-around px-2 pt-1.5">
        {TABS.map(({ href, label, Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              aria-label={label}
              className={`flex w-20 flex-col items-center gap-1 rounded-2xl py-1.5 transition-transform active:scale-95 ${
                active ? "text-accent" : "text-muted-foreground"
              }`}
            >
              <span
                className={`flex size-9 items-center justify-center rounded-full transition-colors ${
                  active ? "bg-accent-soft" : ""
                }`}
              >
                <Icon className="size-5" strokeWidth={active ? 2 : 1.75} />
              </span>
              <span
                className={`text-[11px] leading-none ${active ? "font-medium" : "font-normal"}`}
              >
                {label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
