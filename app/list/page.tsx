"use client";

import { ChevronLeft, Database, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { SummaryCard } from "@/components/summary-card";
import { TransactionRow } from "@/components/transaction-row";
import { todayBangkok } from "@/lib/datetime";
import {
  listTransactions,
  todaySummary,
  type TodaySummary,
  type TransactionWithCategory,
} from "@/lib/local-store";

function dateLabel(date: string): string {
  const today = todayBangkok();
  if (date === today) return "วันนี้";
  const [y, m, d] = date.split("-").map(Number);
  const parsed = new Date(y, m - 1, d);
  if (Number.isNaN(parsed.getTime())) return date;
  return new Intl.DateTimeFormat("th-TH", {
    day: "numeric",
    month: "short",
    year: parsed.getFullYear() === new Date().getFullYear() ? undefined : "numeric",
  }).format(parsed);
}

/** จอรายการ — รายการต่อวัน (มติ 5: จอรายการแบบ W2) */
export default function ListPage() {
  const router = useRouter();
  const [rows, setRows] = useState<TransactionWithCategory[] | null>(null);
  const [summary, setSummary] = useState<TodaySummary | null>(null);

  const refresh = useCallback(async () => {
    const [txs, summary] = await Promise.all([listTransactions(), todaySummary()]);
    setRows(txs);
    setSummary(summary);
  }, []);

  useEffect(() => {
    void (async () => {
      await refresh();
    })();
  }, [refresh]);

  const groups = useMemo(() => {
    if (!rows) return [];
    const byDate = new Map<string, TransactionWithCategory[]>();
    for (const tx of rows) {
      const list = byDate.get(tx.date) ?? [];
      list.push(tx);
      byDate.set(tx.date, list);
    }
    return [...byDate.entries()].map(([date, txs]) => ({ date, txs }));
  }, [rows]);

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 pb-10 pt-6">
      <header className="relative flex items-center justify-center">
        <Link
          href="/"
          aria-label="ย้อนกลับ"
          className="absolute left-0 flex size-10 items-center justify-center rounded-full text-foreground transition-transform active:scale-95"
        >
          <ChevronLeft className="size-6" strokeWidth={1.75} />
        </Link>
        <h1 className="text-xl font-bold">รายการต่อวัน</h1>
        <Link
          href="/data"
          aria-label="ข้อมูล"
          className="absolute right-0 flex size-10 items-center justify-center text-accent transition-transform active:scale-95"
        >
          <Database className="size-5" strokeWidth={1.75} />
        </Link>
      </header>

      {rows === null || summary === null ? (
        <div className="flex flex-col gap-4" aria-hidden>
          <div className="skeleton h-40 rounded-3xl" />
          <div className="skeleton h-72 rounded-3xl" />
        </div>
      ) : (
        <>
          <SummaryCard summary={summary} />

          {groups.length === 0 ? (
            <section className="flex flex-col items-center gap-4 px-6 py-16 text-center">
              <span className="flex size-24 items-center justify-center rounded-full bg-accent-soft">
                <Plus className="size-10 text-accent" strokeWidth={1.75} />
              </span>
              <p className="text-xl font-bold">ยังไม่มีรายการ</p>
              <p className="text-muted-foreground">
                เริ่มจดรายรับ-รายจ่ายรายการแรกได้เลย
              </p>
              <Link
                href="/"
                className="mt-2 rounded-full bg-primary px-10 py-3.5 text-lg font-bold text-primary-foreground shadow-sm transition-transform active:scale-[0.98]"
              >
                ไปจดด่วน
              </Link>
            </section>
          ) : (
            groups.map(({ date, txs }) => (
              <section key={date} className="mt-1">
                <h2 className="mb-2 px-1 text-sm text-muted-foreground">
                  {dateLabel(date)}
                </h2>
                <div className="divide-y hairline overflow-hidden rounded-3xl border hairline bg-card shadow-sm">
                  {txs.map((tx, i) => (
                    <TransactionRow
                      key={tx.id}
                      tx={tx}
                      index={i}
                      onOpen={(t) => router.push(`/edit?id=${t.id}`)}
                    />
                  ))}
                </div>
              </section>
            ))
          )}
        </>
      )}
    </main>
  );
}
