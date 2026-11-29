import { requireSession } from "@/lib/session";
import { AppNav } from "@/components/app-nav";
import { BottomNav } from "@/components/bottom-nav";
import { QuickEntry } from "@/components/quick-entry";
import { SyncWatcher } from "@/components/sync-watcher";

// ทุกหน้าใต้ layout นี้ต้องการ session (cookies) — render ตอน request เสมอ
export const instant = false;

export default async function AuthenticatedLayout({
  children,
}: LayoutProps<"/">) {
  await requireSession();
  return (
    <div className="flex min-h-dvh flex-col">
      <AppNav />
      <QuickEntry />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pt-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] md:pb-10 safe-x [--safe-x-floor:1rem]">
        {children}
      </main>
      {/* เมนูล่าง + FAB จดด่วน (มือถือ) — desktop ใช้เมนูบนเดิม */}
      <BottomNav />
      {/* ตัวกระตุ้น sync ทุกหน้า + toast/refresh หลัง sync สำเร็จ (จุดเดียว) */}
      <SyncWatcher />
    </div>
  );
}
