"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { History, RotateCcw, Search, SearchX, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PiggyEmpty } from "@/components/piggy-empty";
import { SummaryCard } from "@/components/summary-card";
import { TransactionRow } from "@/components/transaction-row";
import { UndoBar } from "@/components/undo-bar";
import { useUndoDelete } from "@/components/undo-delete";
import { formatBaht } from "@/lib/amount";
import { dateLabel } from "@/lib/format";
import {
  currentMonthBangkok,
  monthLabel,
  shiftMonth,
} from "@/lib/datetime";
import {
  deleteTransaction,
  listTransactionsByMonth,
  restoreTransaction,
  todaySummary,
  type TodaySummary,
  type TransactionWithCategory,
} from "@/lib/local-store";

const MONTHS_KEY = "list.months";

/** ลำดับเดิมของ list: วันใหม่ก่อนเก่า แล้ว id ใหม่ก่อนเก่า (ใช้ทั้งตอนโหลดและตอน undo คืนแถว) */
function newestFirst(a: TransactionWithCategory, b: TransactionWithCategory): number {
  return b.date.localeCompare(a.date) || b.id - a.id;
}

function isMonth(value: string): boolean {
  return /^\d{4}-(?:0[1-9]|1[0-2])$/.test(value);
}

function readStoredMonths(): string[] | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(MONTHS_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    const months = parsed.filter((m): m is string => typeof m === "string" && isMonth(m));
    return months.length > 0 ? months : null;
  } catch {
    return null;
  }
}

function storeMonths(months: string[]): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(MONTHS_KEY, JSON.stringify(months));
  } catch {
    // sessionStorage เต็ม/ถูกปิด — หน้าต่างเดือนไม่คงหลัง refresh ก็ยังใช้งานได้
  }
}

/** ค้นหาจากรายการที่โหลดแล้ว — โน้ต substring (ไม่สนตัวพิมพ์, โน้ต null ไม่ match) หรือจำนวนเงินตรงตัว */
function matchesSearch(tx: TransactionWithCategory, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  if (tx.note !== null && tx.note.toLowerCase().includes(q)) return true;
  const amount = Number(q);
  if (Number.isFinite(amount) && q !== "" && tx.amount === amount) return true;
  return false;
}

/** จอรายการ — รายการต่อวันแบบหน้าต่างเดือน (การ์ด 3: เริ่มเดือนปัจจุบัน + โหลดย้อนทีละเดือน + ค้นหา) */
export default function ListPage() {
  const router = useRouter();
  const [months, setMonths] = useState<string[] | null>(null);
  const [rows, setRows] = useState<TransactionWithCategory[] | null>(null);
  const [summary, setSummary] = useState<TodaySummary | null>(null);
  const [query, setQuery] = useState("");
  const [loadingMore, setLoadingMore] = useState(false);
  /** ลบจากแถว + หน้าต่าง undo 5s (ATLA-998 กลุ่ม 3 · ADR-0005) — ลบจริงตั้งแต่กด เลิกทำคืนแถวเดิม */
  const { pending, schedule, undo } = useUndoDelete();
  const reduce = Boolean(useReducedMotion());

  const loadMonths = useCallback(async (list: string[]) => {
    const loaded = await Promise.all(list.map((m) => listTransactionsByMonth(m)));
    const merged = loaded.flat().sort(newestFirst);
    setRows(merged);
    setSummary(await todaySummary());
  }, []);

  useEffect(() => {
    void (async () => {
      const current = currentMonthBangkok();
      const stored = readStoredMonths();
      const initial =
        stored && stored.includes(current) ? stored : [current, ...(stored ?? []).filter((m) => m !== current)];
      setMonths(initial);
      storeMonths(initial);
      await loadMonths(initial);
    })();
  }, [loadMonths]);

  const loadPrevious = useCallback(async () => {
    if (!months || loadingMore) return;
    setLoadingMore(true);
    try {
      const next = [...months, shiftMonth(months[months.length - 1], -1)];
      await loadMonths(next);
      setMonths(next);
      storeMonths(next);
    } finally {
      setLoadingMore(false);
    }
  }, [months, loadingMore, loadMonths]);

  const backToCurrent = useCallback(async () => {
    if (!months) return;
    const current = currentMonthBangkok();
    if (months.length === 1 && months[0] === current) return;
    setMonths([current]);
    storeMonths([current]);
    await loadMonths([current]);
  }, [months, loadMonths]);

  const groups = useMemo(() => {
    if (!rows) return [];
    const filtered = query.trim() ? rows.filter((tx) => matchesSearch(tx, query)) : rows;
    const byDate = new Map<string, TransactionWithCategory[]>();
    for (const tx of filtered) {
      const list = byDate.get(tx.date) ?? [];
      list.push(tx);
      byDate.set(tx.date, list);
    }
    return [...byDate.entries()].map(([date, txs]) => ({ date, txs }));
  }, [rows, query]);

  /** กดลบจากแถว — ตัดออกจาก UI ทันที (ยุบด้วย exit animation) พร้อมลบจริงใน DB;
   *  ลบจริงตั้งแต่กด = refresh กลาง window แล้วแถวไม่กลับ (ADR-0005) · เลิกทำภายใน 5s คืนแถวเดิม */
  const removeTx = useCallback(
    (tx: TransactionWithCategory) => {
      setRows((cur) => (cur ? cur.filter((r) => r.id !== tx.id) : cur));
      void todaySummary().then(setSummary);
      schedule({
        id: String(tx.id),
        label: `ลบ "${tx.note ?? (tx.type === "income" ? "รายรับ" : "รายจ่าย")}" • ฿${formatBaht(tx.amount, { decimals: true })} แล้ว`,
        commit: () => {
          void deleteTransaction(tx.id);
        },
        undo: () => {
          void restoreTransaction(tx).then(async () => {
            setRows((cur) =>
              cur ? [...cur.filter((r) => r.id !== tx.id), tx].sort(newestFirst) : cur
            );
            setSummary(await todaySummary());
          });
        },
      });
    },
    [schedule]
  );

  const searching = query.trim() !== "";
  const canGoBack = months !== null && months.length > 1;
  const nextOldMonth = months ? shiftMonth(months[months.length - 1], -1) : null;

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 pb-28 pt-6">
      <header className="flex items-center justify-center">
        <h1 className="text-xl font-bold">รายการต่อวัน</h1>
      </header>

      <div className="relative">
        <Search
          className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
          strokeWidth={1.75}
        />
        <input
          type="search"
          inputMode="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="ค้นหาโน้ตหรือจำนวนเงิน"
          aria-label="ค้นหารายการ"
          className="h-12 w-full rounded-full border hairline bg-card pl-12 pr-12 text-base shadow-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-search-cancel-button]:hidden"
        />
        {query !== "" ? (
          <button
            type="button"
            aria-label="ล้างคำค้นหา"
            onClick={() => setQuery("")}
            className="absolute right-1.5 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-transform active:scale-95"
          >
            <X className="size-5" strokeWidth={1.75} />
          </button>
        ) : null}
      </div>

      {canGoBack && !searching ? (
        <button
          type="button"
          onClick={() => void backToCurrent()}
          className="mx-auto flex items-center gap-1.5 rounded-full bg-accent-soft px-4 py-2 text-sm font-semibold text-accent transition-transform active:scale-95"
        >
          <RotateCcw className="size-4" strokeWidth={1.75} />
          กลับเดือนปัจจุบัน
        </button>
      ) : null}

      {rows === null || summary === null ? (
        <div className="flex flex-col gap-4" aria-hidden>
          <div className="skeleton h-40 rounded-3xl" />
          <div className="skeleton h-72 rounded-3xl" />
        </div>
      ) : (
        <>
          <SummaryCard summary={summary} />

          {groups.length === 0 ? (
            searching ? (
              <section className="flex flex-col items-center gap-4 px-6 py-16 text-center">
                <span className="flex size-24 items-center justify-center rounded-full bg-accent-soft">
                  <SearchX className="size-10 text-accent" strokeWidth={1.75} />
                </span>
                <p className="text-xl font-bold">ไม่พบรายการที่ค้นหา</p>
                <p className="text-muted-foreground">
                  ค้นจากเดือนที่โหลดไว้แล้วเท่านั้น — โหลดเดือนก่อนหน้าเพิ่มเพื่อค้นย้อนได้
                </p>
              </section>
            ) : (
              <section className="flex flex-col items-center gap-2 px-6 py-12 text-center">
                <PiggyEmpty />
                <p className="text-xl font-bold">ยังไม่มีรายการ</p>
                <p className="text-muted-foreground">
                  เริ่มจดรายรับ-รายจ่ายรายการแรกได้ที่แท็บ จด ด้านล่าง
                </p>
              </section>
            )
          ) : (
            groups.map(({ date, txs }) => (
              <section key={date} className="mt-1">
                <h2 className="mb-2 px-1 text-sm text-muted-foreground">
                  {dateLabel(date)}
                </h2>
                <div className="divide-y hairline overflow-hidden rounded-3xl border hairline bg-card shadow-sm">
                  {/* ลบแถว: ยุบ height+opacity 0.25s — แถวอื่น reflow ตามลื่น ๆ · undo กลับมาทิศตรงข้าม */}
                  <AnimatePresence initial={false}>
                    {txs.map((tx, i) => (
                      <motion.div
                        key={tx.id}
                        className="overflow-hidden"
                        initial={reduce ? false : { height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={reduce ? undefined : { height: 0, opacity: 0 }}
                        transition={{ duration: reduce ? 0 : 0.25, ease: "easeOut" }}
                      >
                        <TransactionRow
                          tx={tx}
                          index={i}
                          onOpen={(t) => router.push(`/edit?id=${t.id}`)}
                          onDelete={removeTx}
                        />
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              </section>
            ))
          )}

          {!searching && nextOldMonth ? (
            <button
              type="button"
              onClick={() => void loadPrevious()}
              disabled={loadingMore}
              className="mt-1 flex items-center justify-center gap-2 rounded-3xl border hairline bg-card px-6 py-4 text-base font-semibold shadow-sm transition-transform active:scale-[0.99] disabled:opacity-60"
            >
              <History className="size-5 text-accent" strokeWidth={1.75} />
              {loadingMore
                ? "กำลังโหลด…"
                : `โหลดเดือนก่อนหน้า (${monthLabel(nextOldMonth)})`}
            </button>
          ) : null}

          <UndoBar entry={pending.at(-1) ?? null} onUndo={() => undo()} />
        </>
      )}
    </main>
  );
}
