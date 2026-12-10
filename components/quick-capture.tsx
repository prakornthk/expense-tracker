"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { CalendarClock, CheckCheck } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { SuccessBurst } from "@/components/success-burst";
import { formatBaht } from "@/lib/amount";
import { todayBangkok } from "@/lib/datetime";
import { dateLabel } from "@/lib/format";
import { StoreError, quickEntry, type QuickEntryResult, type TransactionType } from "@/lib/local-store";

/** toggle รายจ่าย/รายรับ — indicator จอละไม่เกิน 2 ชิ้น (motion budget) */
export function TypeSegmented({
  value,
  onChange,
  label,
}: {
  value: TransactionType;
  onChange: (v: TransactionType) => void;
  label?: string;
}) {
  return (
    <div>
      {label ? <p className="mb-2 text-base font-bold">{label}</p> : null}
      <div
        role="tablist"
        aria-label="ประเภทรายการ"
        className="grid grid-cols-2 rounded-full bg-muted p-1"
      >
        {(["expense", "income"] as const).map((t) => {
          const active = value === t;
          return (
            <button
              key={t}
              role="tab"
              aria-selected={active}
              type="button"
              onClick={() => onChange(t)}
              className={`relative rounded-full py-2.5 text-center text-base font-semibold transition-colors ${
                active ? "text-foreground" : "text-muted-foreground"
              }`}
            >
              {active ? (
                <motion.span
                  layoutId={label ? "edit-type-pill" : "quick-type-pill"}
                  className="absolute inset-0 rounded-full border hairline bg-card shadow-sm"
                  transition={{ type: "spring", stiffness: 500, damping: 40 }}
                />
              ) : null}
              <span className="relative">{t === "expense" ? "รายจ่าย" : "รายรับ"}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Card จดรายการ — พิมพ์บรรทัดเดียว เช่น `60 กาแฟ` (มติ 8 / AC5) */
export function QuickCapture({
  onSaved,
}: {
  onSaved: (result: QuickEntryResult) => void;
}) {
  const [type, setType] = useState<TransactionType>("expense");
  const [text, setText] = useState("");
  const [saved, setSaved] = useState<QuickEntryResult | null>(null);
  /** S1 — นับจำนวนครั้งที่บันทึกสำเร็จ เป็น key ให้อนิเมชั่นเล่นซ้ำทุกครั้ง (ATLA-948) */
  const [burst, setBurst] = useState(0);
  const reduce = useReducedMotion();
  const today = todayBangkok();

  async function save() {
    if (!text.trim()) {
      toast.error("กรุณาพิมพ์รายการ");
      return;
    }
    try {
      const result = await quickEntry(text, type);
      setSaved(result);
      setText("");
      setBurst((b) => b + 1);
      onSaved(result);
    } catch (error) {
      if (error instanceof StoreError) toast.error(error.message);
      else toast.error("บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง");
    }
  }

  return (
    <section className="relative overflow-hidden rounded-3xl border hairline bg-card p-5 shadow-sm">
      <h2 className="text-xl font-bold">จดรายการ</h2>
      <div className="mt-4">
        <TypeSegmented value={type} onChange={setType} />
      </div>
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") void save();
        }}
        placeholder="เช่น 60 กาแฟ"
        inputMode="text"
        autoComplete="off"
        aria-label="จดรายการบรรทัดเดียว เช่น 60 กาแฟ"
        className="mt-4 w-full rounded-2xl border hairline bg-muted px-4 py-4 text-lg text-foreground outline-none transition-shadow placeholder:text-muted-foreground focus-visible:ring-4 focus-visible:ring-ring"
      />
      <div className="mt-3 min-h-[28px]" aria-live="polite">
        <AnimatePresence initial={false}>
          {saved ? (
            <motion.p
              key={saved.id}
              initial={reduce ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex items-start gap-2.5 font-semibold text-accent"
            >
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent-soft">
                <CheckCheck className="size-4 text-accent" strokeWidth={2.5} />
              </span>
              <span>
                บันทึกแล้ว: {saved.note ?? "รายการ"} ฿{formatBaht(saved.amount, { decimals: true })} •{" "}
                {saved.category_name ?? "ไม่มีหมวด"}
                {saved.date !== today ? (
                  <span className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-muted-foreground">
                    <CalendarClock className="size-3.5" strokeWidth={1.75} />
                    จดไว้วัน {dateLabel(saved.date)}
                  </span>
                ) : null}
              </span>
            </motion.p>
          ) : null}
        </AnimatePresence>
      </div>
      <button
        type="button"
        onClick={() => void save()}
        className="mt-2 w-full rounded-full bg-primary py-4 text-center text-lg font-bold text-primary-foreground shadow-sm transition-transform active:scale-[0.98]"
      >
        บันทึก
      </button>
      {burst > 0 ? <SuccessBurst key={burst} /> : null}
    </section>
  );
}
