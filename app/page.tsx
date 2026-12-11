"use client";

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
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 pb-28 pt-6">
      <header className="flex items-start">
        <h1 className="text-[28px] font-bold leading-none">จดด่วน</h1>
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
