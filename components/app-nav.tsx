"use client";

import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { LayoutDashboard, ReceiptText, Tags, ClipboardCheck, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";

const links = [
  { href: "/", label: "หน้าแรก", icon: LayoutDashboard },
  { href: "/transactions", label: "รายการ", icon: ReceiptText },
  { href: "/audit", label: "ตรวจสอบ", icon: ClipboardCheck },
  { href: "/categories", label: "หมวด", icon: Tags },
];

export function AppNav() {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
  }

  return (
    <header className="safe-t sticky top-0 z-20 border-b bg-background/95 backdrop-blur">
      <div className="safe-x mx-auto flex h-14 w-full max-w-2xl items-center justify-between gap-2">
        <nav className="hidden items-center gap-1 md:flex" aria-label="เมนูหลัก">
          {links.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <Icon className="size-4" aria-hidden />
                {label}
              </Link>
            );
          })}
        </nav>
        <span className="text-sm font-semibold md:hidden">Expense Tracker</span>
        <Button
          variant="ghost"
          size="sm"
          onClick={handleLogout}
          className="gap-1.5 text-muted-foreground"
        >
          <LogOut className="size-4" aria-hidden />
          <span className="hidden sm:inline">ออกจากระบบ</span>
        </Button>
      </div>
    </header>
  );
}
