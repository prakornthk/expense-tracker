"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  BatteryCharging,
  CalendarX2,
  Share2,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { BatteryMascot, type MascotMode } from "@/components/battery-mascot";
import { useCountUp } from "@/components/count-up";
import { MonthSlide, MonthSwitcher, type MonthDirection } from "@/components/month-slide";
import { SaveConfirmOverlay, type SaveConfirmContent } from "@/components/save-confirm-overlay";
import { UndoBar } from "@/components/undo-bar";
import { useUndoDelete } from "@/components/undo-delete";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatBaht } from "@/lib/amount";
import {
  currentMonthBangkok,
  monthLabel,
  shiftMonth,
} from "@/lib/datetime";
import {
  EV_SESSION_SAVED_EVENT,
  defaultChargeDate,
  deleteEvSession,
  evCost,
  evMonthlySummary,
  groupEvSessionsByDate,
  listEvSessions,
  listEvSessionsByMonth,
  loadEvDefaults,
  restoreEvSession,
  saveEvSession,
  validateEvInput,
  type EvFieldErrors,
} from "@/lib/ev";
import {
  renderEvMonthlyReport,
  renderEvSessionCard,
  shareOrDownloadPng,
} from "@/lib/ev-export";
import { dateLabelTh } from "@/lib/ev-format";
import type { EvSessionRow } from "@/lib/idb";

function fieldError(errors: EvFieldErrors, key: keyof EvFieldErrors, shown: boolean) {
  if (!shown) return null;
  const message = errors[key];
  if (!message) return null;
  return <p className="text-xs text-destructive">{message}</p>;
}

/** E2 (ATLA-950) — ตัวเลขคำนวณสด fade/slide สั้น ๆ ทุกครั้งที่ input เปลี่ยน — reduced-motion: แสดงค่าตรง */
function LiveValue({ text, reduce }: { text: string; reduce: boolean }) {
  if (reduce) return <>{text}</>;
  return (
    <motion.span
      key={text}
      className="inline-block"
      initial={{ opacity: 0, y: 5 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
    >
      {text}
    </motion.span>
  );
}

/** E4 (ATLA-950) — ตัวเลขสรุปเดือน count-up ทุกครั้งที่สลับเดือน — reduced-motion: ค่าเต็มทันที */
function MonthStat({
  label,
  value,
  format,
  suffix,
  accent,
}: {
  label: string;
  value: number;
  format: (v: number) => string;
  suffix?: string;
  accent?: boolean;
}) {
  const display = useCountUp(value);
  return (
    <div className="flex flex-col gap-1">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className={`tnum text-2xl font-bold${accent ? " text-accent" : ""}`}>
        {format(display)}
        {suffix ? (
          <>
            {" "}
            <span className="text-sm font-medium">{suffix}</span>
          </>
        ) : null}
      </span>
    </div>
  );
}

/**
 * จอ EV (ATLA-947) — tab ที่ 5 แยกจากสมุดรายจ่ายสมบูรณ์ (มติ 2, 3)
 * ฟอร์ม 4 ช่อง + คำนวณสด + ประวัติ (ใหม่สุดบน ลบได้แก้ไม่ได้) + สรุปรายเดือน + export รูป 2 แบบ
 */
export default function EvPage() {
  const [ready, setReady] = useState(false);
  const [km, setKm] = useState("");
  const [whPerKm, setWhPerKm] = useState("");
  const [pricePerUnit, setPricePerUnit] = useState("");
  const [chargeDate, setChargeDate] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [sessions, setSessions] = useState<EvSessionRow[] | null>(null);
  const [month, setMonth] = useState<string | null>(null);
  const [monthSessions, setMonthSessions] = useState<EvSessionRow[] | null>(null);
  const [detail, setDetail] = useState<EvSessionRow | null>(null);
  const [busy, setBusy] = useState(false);
  /** Submit overlay (ATLA-951 B) — session ที่เพิ่งเซฟ โชว์ kWh/บาท แทน burst เดิม */
  const [savedSession, setSavedSession] = useState<EvSessionRow | null>(null);
  /** มาสคอตสต็อต charging (ATLA-951 A) — เล่น ~1.5 วิ หลังบันทึกสำเร็จ; ATLA-998: ต่อด้วย
   *  cheer ~0.9s ครั้งเดียว (เชียร์ตอนชาร์จเสร็จ ไม่ลูป) แล้วกลับ idle; reduced-motion ข้ามทั้งหมด */
  const [charging, setCharging] = useState(false);
  const [cheering, setCheering] = useState(false);
  /** มาสคอตจุดที่ 2 — เศร้าแวบเดียว ≤ 0.6s ตอนลบ session (ATLA-998) */
  const [sad, setSad] = useState(false);
  const chargeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cheerTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sadTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** ทิศสไลด์เดือน (ATLA-998 กลุ่ม 1) + กดรัว: โหลดชุดล่าสุดชนะ */
  const [direction, setDirection] = useState<MonthDirection>(1);
  const reloadSeq = useRef(0);
  /** เดือนปัจจุบันแบบ sync — undo คืนแถวแล้ว reload เดือนล่าสุดเสมอ แม้สลับเดือนระหว่าง window */
  const monthRef = useRef<string | null>(null);
  /** ลบ session จากแถว/ดีเทล + หน้าต่าง undo 5s (ATLA-998 กลุ่ม 3 · ADR-0005 แทน dialog ยืนยันเดิม) */
  const { pending, schedule, undo } = useUndoDelete();
  const reduce = Boolean(useReducedMotion());

  const reload = useCallback(async (activeMonth: string) => {
    const seq = ++reloadSeq.current;
    const [all, inMonth] = await Promise.all([
      listEvSessions(),
      listEvSessionsByMonth(activeMonth),
    ]);
    if (seq !== reloadSeq.current) return;
    setSessions(all);
    setMonthSessions(inMonth);
  }, []);

  useEffect(() => {
    void (async () => {
      const [defaults] = await Promise.all([loadEvDefaults()]);
      const today = defaultChargeDate();
      if (defaults.whPerKm !== null) setWhPerKm(String(defaults.whPerKm));
      if (defaults.pricePerUnit !== null) setPricePerUnit(String(defaults.pricePerUnit));
      setChargeDate(today);
      monthRef.current = currentMonthBangkok();
      setMonth(currentMonthBangkok());
      await reload(currentMonthBangkok());
      setReady(true);
    })();
    return () => {
      if (chargeTimer.current) clearTimeout(chargeTimer.current);
      if (cheerTimer.current) clearTimeout(cheerTimer.current);
      if (sadTimer.current) clearTimeout(sadTimer.current);
    };
  }, [reload]);

  const parsed = {
    km: Number.parseFloat(km.replace(/,/g, "")),
    whPerKm: Number.parseFloat(whPerKm.replace(/,/g, "")),
    pricePerUnit: Number.parseFloat(pricePerUnit.replace(/,/g, "")),
    chargeDate,
  };
  const errors = validateEvInput(parsed);
  const valid = Object.keys(errors).length === 0;
  // คำนวณสด (มติ 6) — แสดงเฉพาะเมื่อ input ผ่านทุกช่อง จึงไม่มีทางโชว์ติดลบ/NaN (AC เพิ่มเติม 2)
  const live = valid ? evCost(parsed.km, parsed.whPerKm, parsed.pricePerUnit) : null;

  async function save() {
    setSubmitted(true);
    if (!valid) return;
    setBusy(true);
    try {
      const row = await saveEvSession(parsed);
      // E5 (ATLA-950) — บอก bottom nav ให้ pulse ไอคอน EV 1 ครั้ง
      window.dispatchEvent(new CustomEvent(EV_SESSION_SAVED_EVENT));
      // Submit overlay (ATLA-951 B) — เลย์เออร์ยืนยันเดียว แทน toast + burst เดิม
      setSavedSession(row);
      // มาสคอต (ATLA-951 A) — สายชาร์จปรากฏ + pose ชาร์จ ~1.5 วิ แล้วเชียร์ครั้งเดียว
      // (ATLA-998 จุดที่ 3 — ชาร์จเสร็จ ~0.9s ไม่ลูป) กลับ idle; reduced-motion ไม่เล่นทั้งสาย
      if (!reduce) {
        setCharging(true);
        if (chargeTimer.current) clearTimeout(chargeTimer.current);
        if (cheerTimer.current) clearTimeout(cheerTimer.current);
        chargeTimer.current = setTimeout(() => {
          setCharging(false);
          setCheering(true);
          cheerTimer.current = setTimeout(() => setCheering(false), 900);
        }, 1500);
      }
      setKm("");
      setChargeDate(defaultChargeDate());
      setSubmitted(false);
      await reload(month!);
    } catch {
      toast.error("บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง");
    } finally {
      setBusy(false);
    }
  }

  const overlayContent: SaveConfirmContent | null = useMemo(() => {
    if (!savedSession) return null;
    return {
      icon: BatteryCharging,
      title: "บันทึก session แล้ว",
      body: (
        <>
          <p className="tnum mt-1 text-2xl font-bold text-accent">
            ฿{formatBaht(savedSession.cost_baht, { decimals: true })}
          </p>
          <p className="tnum mt-1 text-sm font-semibold">
            {formatBaht(savedSession.kwh, { decimals: true })} kWh • {formatBaht(savedSession.km)} กม.
          </p>
          <p className="mt-2 inline-flex rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
            {dateLabelTh(savedSession.charge_date)}
          </p>
        </>
      ),
    };
  }, [savedSession]);
  const dismissOverlay = useMemo(() => () => setSavedSession(null), []);

  const switchMonth = (delta: number) => {
    if (!month) return;
    setDirection(delta > 0 ? 1 : -1);
    const next = shiftMonth(month, delta);
    monthRef.current = next;
    setMonth(next);
    void reload(next);
  };

  /** ลบ session — ตัดออกจาก UI ทันที (ยุบด้วย exit animation เดิมของแถว) + มาสคอตเศร้าแวบ ≤ 0.6s
   *  ลบจริงใน DB ตั้งแต่กด = refresh กลาง window แล้วแถวไม่กลับ (ATLA-998 กลุ่ม 3 · ADR-0005
   *  แทน dialog ยืนยันเดิม มติ 7) · เลิกทำภายใน 5s คืนแถวเดิมด้วย id เดิมแล้ว reload มุมมองล่าสุด */
  function removeSession(session: EvSessionRow) {
    setDetail(null);
    setSad(true);
    if (sadTimer.current) clearTimeout(sadTimer.current);
    sadTimer.current = setTimeout(() => setSad(false), 600);
    setSessions((cur) => (cur ? cur.filter((s) => s.id !== session.id) : cur));
    setMonthSessions((cur) => (cur ? cur.filter((s) => s.id !== session.id) : cur));
    schedule({
      id: String(session.id),
      label: `ลบ "${dateLabelTh(session.charge_date)}" • ฿${formatBaht(session.cost_baht, { decimals: true })} แล้ว`,
      commit: () => {
        if (session.id === undefined) return;
        void deleteEvSession(session.id);
      },
      undo: () => {
        const activeMonth = monthRef.current;
        if (activeMonth === null) return;
        void restoreEvSession(session).then(() => reload(activeMonth));
      },
    });
  }

  async function exportSessionCard(session: EvSessionRow) {
    setBusy(true);
    try {
      const blob = await renderEvSessionCard(session);
      const result = await shareOrDownloadPng(blob, `ev-session-${session.charge_date}.png`);
      if (result === "downloaded") toast.success("ดาวน์โหลดรูปแล้ว");
    } catch {
      toast.error("สร้างรูปไม่สำเร็จ ลองใหม่อีกครั้ง");
    } finally {
      setBusy(false);
    }
  }

  async function exportMonthReport() {
    if (!summary) return;
    setBusy(true);
    try {
      const blob = await renderEvMonthlyReport(summary, dayGroups);
      const result = await shareOrDownloadPng(blob, `ev-summary-${summary.month}.png`);
      if (result === "downloaded") toast.success("ดาวน์โหลดรูปแล้ว");
    } catch {
      toast.error("สร้างรูปไม่สำเร็จ ลองใหม่อีกครั้ง");
    } finally {
      setBusy(false);
    }
  }

  if (!ready || month === null || sessions === null || monthSessions === null) {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 pb-28 pt-6" aria-hidden>
        <div className="skeleton h-10 w-48 rounded-full" />
        <div className="skeleton h-72 rounded-3xl" />
        <div className="skeleton h-44 rounded-3xl" />
      </main>
    );
  }

  const summary = evMonthlySummary(month, monthSessions);
  const dayGroups = groupEvSessionsByDate(monthSessions);
  // มาสคอต 5 สต็อต (ATLA-951 A + ATLA-998) — charging > cheer (เชียร์ครั้งเดียวตอนชาร์จเสร็จ)
  //  > sad (เศร้าแวบตอนลบ) > empty (ประวัติว่าง = หลับขด) > idle
  const mascotMode: MascotMode = charging
    ? "charging"
    : cheering
      ? "cheer"
      : sad
        ? "sad"
        : sessions.length === 0
          ? "empty"
          : "idle";

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 pb-28 pt-6">
      <header className="flex items-center justify-center gap-2">
        <BatteryCharging className="size-5 text-accent" strokeWidth={1.75} />
        <h1 className="text-xl font-bold">ค่าเติมไฟ EV</h1>
      </header>

      {/* มาสคอตแบต 3 สต็อต (ATLA-951 A) — ช่องสูงคงที่ ไม่กระโดด layout ระหว่างสลับสต็อต */}
      <section
        aria-label="มาสคอตแบตเตอรี่"
        className="flex h-[184px] flex-col items-center justify-center"
      >
        <div className="size-[132px]">
          <BatteryMascot mode={mascotMode} reduce={reduce} />
        </div>
        {mascotMode === "empty" ? (
          <>
            <p className="mt-1 text-base font-bold">ยังไม่มีรายการเติมไฟ</p>
            <p className="text-sm text-muted-foreground">กรอกฟอร์มด้านบนเพื่อบันทึก session แรก</p>
          </>
        ) : null}
      </section>

      {/* ฟอร์ม 4 ช่อง + คำนวณสด (มติ 6, AC เพิ่มเติม 2) — E1: overlay แบตชาร์จตอนบันทึกสำเร็จ */}
      <section className="relative rounded-3xl border hairline bg-card px-5 py-4 shadow-sm">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ev-km">ระยะทาง (กม.)</Label>
            <Input
              id="ev-km"
              type="number"
              inputMode="decimal"
              step="any"
              min="0"
              placeholder="เช่น 45.6"
              value={km}
              onChange={(e) => setKm(e.target.value)}
              aria-invalid={submitted && !valid && Boolean(errors.km) || undefined}
            />
            {fieldError(errors, "km", submitted)}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ev-wh">ประสิทธิภาพ (Wh/km)</Label>
              <Input
                id="ev-wh"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                placeholder="เช่น 150"
                value={whPerKm}
                onChange={(e) => setWhPerKm(e.target.value)}
                aria-invalid={submitted && Boolean(errors.whPerKm) || undefined}
              />
              {fieldError(errors, "whPerKm", submitted)}
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ev-price">ราคาไฟ (บาท/หน่วย)</Label>
              <Input
                id="ev-price"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                placeholder="เช่น 4.2"
                value={pricePerUnit}
                onChange={(e) => setPricePerUnit(e.target.value)}
                aria-invalid={submitted && Boolean(errors.pricePerUnit) || undefined}
              />
              {fieldError(errors, "pricePerUnit", submitted)}
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ev-date">วันที่เติมไฟ</Label>
            <Input
              id="ev-date"
              type="date"
              value={chargeDate}
              onChange={(e) => setChargeDate(e.target.value)}
              aria-invalid={submitted && Boolean(errors.chargeDate) || undefined}
            />
            {fieldError(errors, "chargeDate", submitted)}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="flex flex-col items-center gap-0.5 rounded-2xl bg-accent-soft px-3 py-3">
            <span className="text-xs text-muted-foreground">พลังงานที่ใช้</span>
            <span className="tnum text-lg font-bold text-accent">
              {live ? (
                <LiveValue text={`${formatBaht(live.kwh, { decimals: true })} kWh`} reduce={reduce} />
              ) : (
                "—"
              )}
            </span>
          </div>
          <div className="flex flex-col items-center gap-0.5 rounded-2xl bg-accent-soft px-3 py-3">
            <span className="text-xs text-muted-foreground">ค่าเติมไฟ</span>
            <span className="tnum text-lg font-bold text-accent">
              {live ? (
                <LiveValue text={`฿${formatBaht(live.baht, { decimals: true })}`} reduce={reduce} />
              ) : (
                "—"
              )}
            </span>
          </div>
        </div>

        <Button className="mt-4 h-12 w-full text-base" onClick={() => void save()} disabled={busy}>
          บันทึก session
        </Button>
        <p className="mt-2 text-center text-xs text-muted-foreground">
          ค่า Wh/km และราคาต่อหน่วยล่าสุดจะถูกจำไว้เป็นค่าเริ่มต้นครั้งถัดไป
        </p>
      </section>

      {/* ประวัติ session — ใหม่สุดบน (มติ 7); ว่างซ่อนทั้งชุด — empty state เป็นมาสคอตหลับข้างบนแทน (ATLA-951 A) */}
      {sessions.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-base font-bold">ประวัติ session</h2>
          <div className="flex flex-col [&>*:last-child]:mb-0">
            {/* E3 (ATLA-950) — แถววิ่งเข้า stagger สั้น / ลบแล้วหุบออกนุ่ม ๆ (layout animation)
                (ATLA-998 กลุ่ม 3 — หุบ 0.25s คือ collapse ของการลบ; undo โผล่กลับด้วย entrance เดิม) */}
            <AnimatePresence initial={!reduce}>
              {sessions.map((session, index) => (
                <motion.div
                  key={session.id}
                  layout
                  initial={reduce ? false : { opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={
                    reduce
                      ? undefined
                      : { opacity: 0, height: 0, marginBottom: 0, overflow: "hidden" }
                  }
                  transition={{
                    duration: 0.25,
                    ease: "easeOut",
                    delay: reduce ? 0 : Math.min(index * 0.05, 0.25),
                  }}
                  className="mb-2 flex items-center gap-2 overflow-hidden rounded-2xl border hairline bg-card px-4 py-3 shadow-sm"
                >
                  <button
                    type="button"
                    className="flex min-w-0 flex-1 flex-col items-start gap-0.5 text-left"
                    onClick={() => setDetail(session)}
                    aria-label={`ดูรายละเอียด session ${dateLabelTh(session.charge_date)}`}
                  >
                    <span className="text-sm font-semibold">{dateLabelTh(session.charge_date)}</span>
                    <span className="tnum text-xs text-muted-foreground">
                      {formatBaht(session.km)} กม. • {formatBaht(session.kwh, { decimals: true })} kWh
                    </span>
                    <span className="tnum text-base font-bold text-accent">
                      ฿{formatBaht(session.cost_baht, { decimals: true })}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-transform active:scale-95"
                    onClick={() => void exportSessionCard(session)}
                    disabled={busy}
                    aria-label="ส่งออกรูปการ์ด session นี้"
                  >
                    <Share2 className="size-4" strokeWidth={1.75} />
                  </button>
                  <button
                    type="button"
                    className="flex size-10 shrink-0 items-center justify-center rounded-full text-destructive transition-transform active:scale-95"
                    onClick={() => removeSession(session)}
                    aria-label="ลบ session นี้"
                  >
                    <Trash2 className="size-4" strokeWidth={1.75} />
                  </button>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </section>
      ) : null}

      {/* สรุปรายเดือน — เลื่อนย้อน/ถัดไปได้ (มติ 9) ยึดวันที่เติมไฟ (AC เพิ่มเติม 3)
          เดือนสไลด์ตามทิศปุ่ม + label morph (ATLA-998 กลุ่ม 1) — กดรัวจบที่เดือนล่าสุด (reloadSeq) */}
      <section className="flex flex-col gap-3">
        <MonthSwitcher month={month} direction={direction} onChange={switchMonth} />

        <MonthSlide monthKey={month} direction={direction}>
          <div className="rounded-3xl border hairline bg-card px-5 py-4 shadow-sm">
          <h2 className="text-center text-sm text-muted-foreground">
            สรุปค่าเติมไฟเดือน {monthLabel(month)}
          </h2>
          {summary.count === 0 ? (
            <div className="flex flex-col items-center gap-3 px-6 py-8 text-center">
              <span className="flex size-16 items-center justify-center rounded-full bg-accent-soft">
                <CalendarX2 className="size-8 text-accent" strokeWidth={1.75} />
              </span>
              <p className="font-semibold">ไม่มีการเติมไฟในเดือนนี้</p>
              <p className="text-sm text-muted-foreground">สลับดูเดือนอื่นได้จากปุ่มด้านบน</p>
            </div>
          ) : (
            <>
              <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4 text-center">
                <MonthStat label="จำนวนครั้ง" value={summary.count} format={(v) => formatBaht(Math.round(v))} />
                <MonthStat label="ระยะทางรวม" value={summary.totalKm} format={(v) => formatBaht(v)} suffix="กม." />
                <MonthStat
                  label="พลังงานรวม"
                  value={summary.totalKwh}
                  format={(v) => formatBaht(v, { decimals: true })}
                  suffix="kWh"
                />
                <MonthStat
                  label="ค่าไฟรวม"
                  value={summary.totalBaht}
                  format={(v) => `฿${formatBaht(v, { decimals: true })}`}
                  accent
                />
              </div>
              <Button
                variant="outline"
                className="mt-4 w-full"
                onClick={() => void exportMonthReport()}
                disabled={busy}
              >
                <Share2 data-slot="icon" />
                ส่งออกรูปสรุปเดือนนี้
              </Button>
            </>
          )}
          </div>
        </MonthSlide>
      </section>

      {/* Submit overlay (ATLA-951 B) — ยืนยันบันทึกสไตล์เดียวกับจอ จด */}
      <SaveConfirmOverlay
        content={overlayContent}
        onDismiss={dismissOverlay}
        saveKey={savedSession?.id}
      />

      {/* ดูรายละเอียด session — แก้ไม่ได้ (มติ 7) */}
      <Dialog open={detail !== null} onOpenChange={(open) => !open && setDetail(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>รายละเอียด session</DialogTitle>
            <DialogDescription>
              วันที่เติมไฟ {detail ? dateLabelTh(detail.charge_date) : ""}
            </DialogDescription>
          </DialogHeader>
          {detail ? (
            <div className="divide-y hairline">
              {(
                [
                  { label: "ระยะทาง", value: `${formatBaht(detail.km)} กม.` },
                  { label: "ประสิทธิภาพ", value: `${formatBaht(detail.wh_per_km)} Wh/km` },
                  { label: "ราคาไฟต่อหน่วย", value: `฿${formatBaht(detail.price_per_unit)}` },
                  { label: "พลังงานที่ใช้", value: `${formatBaht(detail.kwh, { decimals: true })} kWh` },
                  { label: "ค่าเติมไฟ", value: `฿${formatBaht(detail.cost_baht, { decimals: true })}` },
                ] as const
              ).map(({ label, value }) => (
                <div key={label} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="text-sm text-muted-foreground">{label}</span>
                  <span className="tnum text-sm font-semibold">{value}</span>
                </div>
              ))}
            </div>
          ) : null}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => detail && void exportSessionCard(detail)}
              disabled={busy}
            >
              <Share2 data-slot="icon" />
              ส่งออกรูปการ์ด
            </Button>
            <Button variant="destructive" onClick={() => detail && removeSession(detail)} disabled={busy}>
              <Trash2 data-slot="icon" />
              ลบ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* หน้าต่าง undo หลังลบ (ATLA-998 กลุ่ม 3 · ADR-0005) — โผล่ทันที ค้าง 5s คืนแถวเดิมได้ */}
      <UndoBar entry={pending.at(-1) ?? null} onUndo={() => undo()} />
    </main>
  );
}
