"use client";

import { List, Database } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { QuickCapture } from "@/components/quick-capture";
import { SummaryCard } from "@/components/summary-card";
import {
  countRows,
  ensureSeeded,
  todaySummary,
  type TodaySummary,
} from "@/lib/local-store";
import { ONBOARDING_SEEN_KEY } from "@/lib/flags";

function HeaderIconButton({
  href,
  label,
  children,
}: {
  href: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <Link href={href} className="flex w-16 flex-col items-center gap-1.5">
      <span className="flex size-12 items-center justify-center rounded-full border hairline bg-card text-accent shadow-sm transition-transform active:scale-95">
        {children}
      </span>
      <span className="text-xs text-muted-foreground">{label}</span>
    </Link>
  );
}

export default function QuickEntryPage() {
  const router = useRouter();
  const [summary, setSummary] = useState<TodaySummary | null>(null);
  const [isEmpty, setIsEmpty] = useState(false);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    const [summary, rows] = await Promise.all([todaySummary(), countRows()]);
    setSummary(summary);
    setIsEmpty(rows.transactions === 0);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await ensureSeeded();
      const seen = localStorage.getItem(ONBOARDING_SEEN_KEY);
      if (!seen && !cancelled) {
        router.replace("/onboarding");
        return;
      }
      await refresh();
      if (!cancelled) setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [refresh, router]);

  function handleSaved() {
    void refresh();
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 pb-10 pt-6">
      <header className="flex items-start justify-between">
        <h1 className="text-[28px] font-bold leading-none">จดด่วน</h1>
        <nav className="flex gap-2" aria-label="เมนูหลัก">
          <HeaderIconButton href="/list" label="รายการ">
            <List className="size-5" strokeWidth={1.75} />
          </HeaderIconButton>
          <HeaderIconButton href="/data" label="ข้อมูล">
            <Database className="size-5" strokeWidth={1.75} />
          </HeaderIconButton>
        </nav>
      </header>

      {ready && summary ? (
        <>
          <SummaryCard summary={summary} />
          <QuickCapture onSaved={handleSaved} />
          {isEmpty ? (
            <p className="px-6 pt-2 text-center text-sm text-muted-foreground">
              ยังไม่มีข้อมูลในเครื่องของคุณ ใช้ช่องแรกเพื่อเริ่มบันทึก — สำรอง/นำเข้าเครื่องได้ที่หน้าข้อมูล
            </p>
          ) : null}
        </>
      ) : (
        <div className="flex flex-col gap-4" aria-hidden>
          <div className="skeleton h-44 rounded-3xl" />
          <div className="skeleton h-64 rounded-3xl" />
        </div>
      )}
    </main>
  );
}
