"use client";

import { CheckCircle2, Copy, Tags } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { TransactionRow } from "@/components/transaction-row";
import { DayCounter } from "@/components/day-counter";
import { MonthSlide, MonthSwitcher, type MonthDirection } from "@/components/month-slide";
import { PiggyEmpty } from "@/components/piggy-empty";
import { useCountUp } from "@/components/count-up";
import {
  CategoryCompareChart,
  CategoryExpenseChart,
  DailyExpenseChart,
} from "@/components/review-charts";
import { formatBaht } from "@/lib/amount";
import {
  counterMoney,
  loadCounterConfig,
  todayStats,
  type CounterMoney,
  type CounterStats,
} from "@/lib/counter";
import { currentMonthBangkok, monthLabel, shiftMonth } from "@/lib/datetime";
import { listTransactionsByMonth, type TransactionWithCategory } from "@/lib/local-store";
import {
  categoryCompareBars,
  categoryExpenseBars,
  categoryTotals,
  dailyExpenseBars,
  findDuplicatePairs,
  findUncategorized,
  monthDiff,
  summarizeMonth,
  type MonthDiff,
} from "@/lib/review";

/** +฿1,234.00 / −฿1,234.00 / ฿0 (ใช้เครื่องหมายลบเต็มเหมือนแถวรายการ) */
function formatSignedBaht(value: number): string {
  const num = `฿${formatBaht(Math.abs(value), { decimals: true })}`;
  if (value > 0) return `+${num}`;
  if (value < 0) return `−${num}`;
  return num;
}

function formatPercent(diff: MonthDiff): string {
  if (diff.percent === null) return "—";
  return `${diff.percent > 0 ? "+" : ""}${diff.percent}%`;
}

function dateLabel(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const parsed = new Date(y, m - 1, d);
  if (Number.isNaN(parsed.getTime())) return date;
  return new Intl.DateTimeFormat("th-TH", {
    day: "numeric",
    month: "short",
    year: parsed.getFullYear() === new Date().getFullYear() ? undefined : "numeric",
  }).format(parsed);
}

function diffColor(diff: MonthDiff): string {
  if (diff.value > 0) return "text-income";
  if (diff.value < 0) return "text-destructive";
  return "text-muted-foreground";
}

/** ยอดสรุปเดือน tick-up จาก 0 ทุกครั้งที่เปลี่ยนเดือน (ATLA-998 กลุ่ม 4 — มติ "นับขึ้นจาก 0")
 *  ภาษาเดียวกับ day-counter (count-up.ts) · 0.45s · reduce-motion แสดงค่าจริงทันที */
function TickValue({ value, format }: { value: number; format: (v: number) => string }) {
  const display = useCountUp(value, 0.45);
  return <span className="tnum truncate text-2xl font-bold">{format(display)}</span>;
}

/** จอทบทวนรายเดือน (การ์ด 2 — ตามนิยาม "การทบทวน" GLOSSARY.md:45-48) — กราฟ SVG เขียนเอง ไม่มี drill-down */
export default function ReviewPage() {
  const router = useRouter();
  const [month, setMonth] = useState<string | null>(null);
  const [rows, setRows] = useState<TransactionWithCategory[] | null>(null);
  const [prevRows, setPrevRows] = useState<TransactionWithCategory[] | null>(null);
  const [counter, setCounter] = useState<CounterStats | null>(null);
  const [money, setMoney] = useState<CounterMoney | null>(null);
  /** ทิศสไลด์ล่าสุดของการเลื่อนเดือน (ATLA-998 กลุ่ม 1) — ▶ = 1, ◀ = -1 */
  const [direction, setDirection] = useState<MonthDirection>(1);
  /** กราฟ grow-in เฉพาะเข้าจอครั้งแรก (ATLA-998 กลุ่ม 2) — สลับเดือนซ้ำเข้าชุดสไลด์แทน */
  const [chartsDrawn, setChartsDrawn] = useState(false);
  /** กดรัว: โหลดชุดล่าสุดชนะเสมอ — เคสเก่า resolve ทีหลังถูกทิ้ง ข้อมูลจึงตรงเดือนล่าสุด */
  const loadSeq = useRef(0);

  const load = useCallback(async (target: string) => {
    const seq = ++loadSeq.current;
    const [current, prev] = await Promise.all([
      listTransactionsByMonth(target),
      listTransactionsByMonth(shiftMonth(target, -1)),
    ]);
    if (seq !== loadSeq.current) return;
    setMonth(target);
    setRows(current);
    setPrevRows(prev);
  }, []);

  useEffect(() => {
    void (async () => {
      await load(currentMonthBangkok());
    })();
    // ตัวนับวันเป็นอิสระจากเดือนที่เลือก (AC ข้อ 5) — โหลดครั้งเดียวตอนเข้าจอ
    void (async () => {
      const config = await loadCounterConfig();
      const stats = todayStats(config);
      setCounter(stats);
      setMoney(counterMoney(stats, config.targetDays, config.dailyAmount));
    })();
  }, [load]);

  const summary = rows ? summarizeMonth(rows) : null;

  const switchMonth = useCallback(
    (delta: number) => {
      if (!month) return;
      // ตั้งเดือน sync ก่อนโหลด (แบบเดียวกับ /ev) — กดรัวสะสม M+1, M+2 จบที่เดือนล่าสุดที่กด
      const next = shiftMonth(month, delta);
      setDirection(delta > 0 ? 1 : -1);
      setMonth(next);
      // mark วาดแล้วเมื่อ "จากเดือนที่กราฟแสดงจริง" เท่านั้น — เข้าจอครั้งแรกที่เดือนว่าง
      // ต้องยัง grow-in เมื่อไปถึงเดือนที่มีข้อมูล (ATLA-998 กลุ่ม 2)
      if (summary !== null && summary.count > 0) setChartsDrawn(true);
      void load(next);
    },
    [month, summary, load]
  );

  const prevSummary = prevRows ? summarizeMonth(prevRows) : null;
  const diffs =
    summary && prevSummary
      ? {
          income: monthDiff(summary.income, prevSummary.income),
          expense: monthDiff(summary.expense, prevSummary.expense),
          net: monthDiff(summary.net, prevSummary.net),
        }
      : null;
  const duplicates = rows ? findDuplicatePairs(rows) : [];
  const uncategorized = rows ? findUncategorized(rows) : [];
  const totals = rows ? categoryTotals(rows) : [];
  const expenseBars = rows ? categoryExpenseBars(rows) : [];
  const dailyBars = rows && month ? dailyExpenseBars(rows, month) : [];
  const compareBars = rows && prevRows ? categoryCompareBars(rows, prevRows) : [];
  const hasFlags = duplicates.length > 0 || uncategorized.length > 0;
  const noExpenseText = "ไม่มีรายจ่ายในเดือนนี้";
  const growIn = !chartsDrawn;

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 pb-28 pt-6">
      <header className="flex items-center justify-center">
        <h1 className="text-xl font-bold">ทบทวนรายเดือน</h1>
      </header>

      {/* ตัวนับวันส่วนตัว — ใต้ header เหนือ month switcher อิสระจากเดือนที่เลือก (ATLA-888) */}
      <DayCounter stats={counter} money={money} />

      {month === null || !summary || !prevSummary || !diffs ? (
        <div className="flex flex-col gap-4" aria-hidden>
          <div className="skeleton h-14 rounded-3xl" />
          <div className="skeleton h-44 rounded-3xl" />
          <div className="skeleton h-52 rounded-3xl" />
          {/* สัดส่วนการ์ดกราฟ 3 ใบ (AC ข้อ 11 — โหลดแล้วไม่กระโดด layout) */}
          <div className="skeleton h-80 rounded-3xl" />
          <div className="skeleton h-64 rounded-3xl" />
          <div className="skeleton h-96 rounded-3xl" />
        </div>
      ) : (
        <>
          <MonthSwitcher month={month} direction={direction} onChange={switchMonth} />

          {/* เนื้อหาผูกเดือน — สไลด์ตามทิศปุ่ม (ATLA-998 กลุ่ม 1), กดรัวจบที่เดือนล่าสุด (loadSeq) */}
          <MonthSlide monthKey={month} direction={direction}>
            <section className="rounded-3xl border hairline bg-card px-6 pb-5 pt-5 shadow-sm">
              <h2 className="text-center text-sm text-muted-foreground">
                สรุปเดือน {monthLabel(month)}
              </h2>
              <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-5 text-center">
                <div className="flex flex-col gap-1">
                  <span className="text-sm text-muted-foreground">ยอดรับ</span>
                  <TickValue
                    value={summary.income}
                    format={(v) => `฿${formatBaht(v, { decimals: true })}`}
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-sm text-muted-foreground">ยอดจ่าย</span>
                  <TickValue
                    value={summary.expense}
                    format={(v) => `฿${formatBaht(v, { decimals: true })}`}
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-sm text-muted-foreground">ยอดสุทธิ</span>
                  <TickValue value={summary.net} format={formatSignedBaht} />
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-sm text-muted-foreground">จำนวนรายการ</span>
                  <TickValue value={summary.count} format={(v) => `${Math.round(v)}`} />
                </div>
              </div>
            </section>

            <section className="rounded-3xl border hairline bg-card px-5 py-4 shadow-sm">
              <h2 className="mb-3 text-base font-bold">
                เทียบเดือนก่อนหน้า ({monthLabel(shiftMonth(month, -1))})
              </h2>
              <div className="divide-y hairline">
                {(
                  [
                    { label: "ยอดรับ", diff: diffs.income },
                    { label: "ยอดจ่าย", diff: diffs.expense },
                    { label: "ยอดสุทธิ", diff: diffs.net },
                  ] as const
                ).map(({ label, diff }) => (
                  <div key={label} className="flex items-center justify-between gap-3 py-3">
                    <span className="text-sm text-muted-foreground">{label}</span>
                    <span className="flex items-center gap-3">
                      <span className="tnum text-base font-semibold">{formatSignedBaht(diff.value)}</span>
                      <span className={`tnum w-16 text-right text-sm font-semibold ${diffColor(diff)}`}>
                        {formatPercent(diff)}
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            </section>

            {summary.count === 0 ? (
              <section className="flex flex-col items-center gap-2 px-6 py-12 text-center">
                <PiggyEmpty />
                <p className="text-xl font-bold">ไม่มีรายการในเดือนนี้</p>
                <p className="text-muted-foreground">สลับดูเดือนอื่นได้จากปุ่มด้านบน</p>
              </section>
            ) : (
              <section className="rounded-3xl border hairline bg-card px-5 py-4 shadow-sm">
                <h2 className="mb-3 text-base font-bold">จุดควรตรวจ</h2>
                {!hasFlags ? (
                  <div className="flex flex-col items-center gap-3 py-6 text-center">
                    <span className="flex size-16 items-center justify-center rounded-full bg-accent-soft">
                      <CheckCircle2 className="size-8 text-accent" strokeWidth={1.75} />
                    </span>
                    <p className="font-semibold">ไม่พบจุดที่ควรตรวจ</p>
                    <p className="text-sm text-muted-foreground">
                      ไม่มีรายการซ้ำและไม่มีรายการตกหมวดในเดือนนี้
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-4">
                    {duplicates.length > 0 ? (
                      <div className="flex flex-col gap-2">
                        <h3 className="flex items-center gap-1.5 px-1 text-sm font-semibold text-muted-foreground">
                          <Copy className="size-4" strokeWidth={1.75} />
                          รายการซ้ำ ({duplicates.length} คู่)
                        </h3>
                        {duplicates.map(([a, b]) => (
                          <div
                            key={`${a.id}-${b.id}`}
                            className="overflow-hidden rounded-2xl border hairline"
                          >
                            <p className="border-b hairline bg-muted px-4 py-2 text-xs text-muted-foreground">
                              {dateLabel(a.date)} • {a.category_name ?? "ไม่มีหมวด"} • ฿
                              {formatBaht(a.amount, { decimals: true })}
                            </p>
                            <div className="divide-y hairline">
                              {[a, b].map((tx, i) => (
                                <TransactionRow
                                  key={tx.id}
                                  tx={tx}
                                  index={i}
                                  hidePill
                                  onOpen={(t) => router.push(`/edit?id=${t.id}`)}
                                />
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : null}

                    {uncategorized.length > 0 ? (
                      <div className="flex flex-col gap-2">
                        <h3 className="flex items-center gap-1.5 px-1 text-sm font-semibold text-muted-foreground">
                          <Tags className="size-4" strokeWidth={1.75} />
                          ตกหมวด ({uncategorized.length} รายการ)
                        </h3>
                        <div className="divide-y hairline overflow-hidden rounded-2xl border hairline">
                          {uncategorized.map((tx, i) => (
                            <TransactionRow
                              key={tx.id}
                              tx={tx}
                              index={Math.min(i, 10)}
                              onOpen={(t) => router.push(`/edit?id=${t.id}`)}
                            />
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>
                )}
              </section>
            )}

            {totals.length > 0 ? (
              <section className="rounded-3xl border hairline bg-card px-5 py-4 shadow-sm">
                <h2 className="mb-3 text-base font-bold">ยอดต่อหมวด</h2>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-muted-foreground">
                      <th className="pb-2 text-left font-medium">หมวด</th>
                      <th className="pb-2 text-right font-medium">รายการ</th>
                      <th className="pb-2 text-right font-medium">รับ</th>
                      <th className="pb-2 text-right font-medium">จ่าย</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y hairline">
                    {totals.map((total) => (
                      <tr key={total.name ?? "none"} className="text-foreground">
                        <td className="py-2.5 font-semibold">
                          {total.name ?? "ไม่มีหมวด"}
                        </td>
                        <td className="tnum py-2.5 text-right text-muted-foreground">
                          {total.count}
                        </td>
                        <td className="tnum py-2.5 text-right text-income">
                          {total.income > 0 ? formatBaht(total.income) : "—"}
                        </td>
                        <td className="tnum py-2.5 text-right">
                          {total.expense > 0 ? formatBaht(total.expense) : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            ) : null}

            {summary.count > 0 ? (
              <>
                <section className="rounded-3xl border hairline bg-card px-5 py-4 shadow-sm">
                  <h2 className="mb-3 text-base font-bold">รายจ่ายแยกตามหมวด</h2>
                  {expenseBars.length > 0 ? (
                    <CategoryExpenseChart growIn={growIn} bars={expenseBars} />
                  ) : (
                    <p className="py-4 text-center text-sm text-muted-foreground">
                      {noExpenseText}
                    </p>
                  )}
                </section>

                <section className="rounded-3xl border hairline bg-card px-5 py-4 shadow-sm">
                  <h2 className="mb-3 text-base font-bold">รายจ่ายรายวัน</h2>
                  {summary.expense > 0 ? (
                    <DailyExpenseChart growIn={growIn} values={dailyBars} month={month} />
                  ) : (
                    <p className="py-4 text-center text-sm text-muted-foreground">
                      {noExpenseText}
                    </p>
                  )}
                </section>

                <section className="rounded-3xl border hairline bg-card px-5 py-4 shadow-sm">
                  <h2 className="mb-3 text-base font-bold">
                    เทียบเดือนก่อนตามหมวด ({monthLabel(shiftMonth(month, -1))})
                  </h2>
                  {compareBars.length > 0 ? (
                    <CategoryCompareChart growIn={growIn} bars={compareBars} />
                  ) : (
                    <p className="py-4 text-center text-sm text-muted-foreground">
                      {noExpenseText}
                    </p>
                  )}
                </section>
              </>
            ) : null}
          </MonthSlide>
        </>
      )}
    </main>
  );
}
