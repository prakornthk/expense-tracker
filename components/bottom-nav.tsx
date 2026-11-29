"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import { CalendarCheck, Home, Plus, Tags } from "lucide-react";
import { BottomSheet } from "@/components/bottom-sheet";
import { QuickEntrySheetContent } from "@/components/quick-entry";
import { cn } from "@/lib/utils";

/** เมนูล่าง 3 ทาง (หน้าแรก/ทบทวน/หมวด) — นิ้วโป้งเดียวถึง (AC 6) */
const NAV_ITEMS = [
  { href: "/", label: "หน้าแรก", icon: Home },
  { href: "/review", label: "ทบทวน", icon: CalendarCheck },
  { href: "/categories", label: "หมวด", icon: Tags },
];

export function BottomNav() {
  const pathname = usePathname();
  const [sheetOpen, setSheetOpen] = useState(false);

  return (
    <>
      {/* FAB จดด่วน — ลอยมุมขวาล่าง เหนือเมนูล่าง */}
      <motion.button
        type="button"
        aria-label="เปิดจดด่วน"
        onClick={() => setSheetOpen(true)}
        whileTap={{ scale: 0.92 }}
        className="aurora-surface fixed z-30 flex size-16 items-center justify-center rounded-full shadow-lg shadow-primary/30 md:hidden right-[calc(1rem+env(safe-area-inset-right))] bottom-[calc(4.75rem+env(safe-area-inset-bottom))]"
      >
        <Plus className="size-7" aria-hidden />
      </motion.button>

      <nav
        aria-label="เมนูล่าง"
        className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 backdrop-blur pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <div className="mx-auto grid w-full max-w-2xl grid-cols-3 px-2 pt-1.5 pb-1.5 safe-x [--safe-x-floor:0.5rem]">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex flex-col items-center gap-0.5 rounded-lg py-1.5 text-[11px] font-medium transition-colors",
                  active ? "text-primary" : "text-muted-foreground"
                )}
              >
                {active && (
                  <motion.span
                    layoutId="bottom-nav-active"
                    className="absolute inset-x-4 top-0 h-0.5 rounded-full bg-primary"
                    transition={{ type: "spring", stiffness: 500, damping: 35 }}
                    aria-hidden
                  />
                )}
                <Icon className="size-5" aria-hidden />
                {label}
              </Link>
            );
          })}
        </div>
      </nav>

      <BottomSheet open={sheetOpen} onClose={() => setSheetOpen(false)} label="จดด่วน">
        <QuickEntrySheetContent />
      </BottomSheet>
    </>
  );
}
