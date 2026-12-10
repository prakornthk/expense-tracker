"use client";

import { motion, useReducedMotion } from "framer-motion";
import { BatteryCharging, ClipboardCheck, Database, List, PencilLine } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { EV_SESSION_SAVED_EVENT } from "@/lib/ev";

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
 * E5 (ATLA-950) — ไอคอน EV pulse/scale เล็ก ๆ 1 ครั้งเมื่อบันทึก EV session สำเร็จ
 * (แตะเฉพาะ animation ของ icon — โครง nav/ตำแหน่ง tab ไม่ถูกแตะ)
 */
export function BottomNav() {
  const pathname = usePathname();
  const reduce = useReducedMotion();
  const [evPulse, setEvPulse] = useState(0);

  useEffect(() => {
    if (reduce) return;
    const onSaved = () => setEvPulse((n) => n + 1);
    window.addEventListener(EV_SESSION_SAVED_EVENT, onSaved);
    return () => window.removeEventListener(EV_SESSION_SAVED_EVENT, onSaved);
  }, [reduce]);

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
                {href === "/ev" && evPulse > 0 ? (
                  <motion.span
                    key={evPulse}
                    className="inline-flex"
                    initial={{ scale: 1 }}
                    animate={{ scale: [1, 1.35, 1] }}
                    transition={{ duration: 0.45, ease: "easeInOut" }}
                  >
                    <Icon className="size-5" strokeWidth={active ? 2 : 1.75} />
                  </motion.span>
                ) : (
                  <Icon className="size-5" strokeWidth={active ? 2 : 1.75} />
                )}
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
