import { requireSession } from "@/lib/session";
import { AppNav } from "@/components/app-nav";
import { QuickEntry } from "@/components/quick-entry";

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
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pb-24 pt-4 md:pb-10">
        {children}
      </main>
    </div>
  );
}
