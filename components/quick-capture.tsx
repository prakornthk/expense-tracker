"use client";

import { motion } from "framer-motion";
import { CalendarClock, CheckCheck } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { SaveConfirmOverlay, type SaveConfirmContent } from "@/components/save-confirm-overlay";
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
      onSaved(result);
    } catch (error) {
      if (error instanceof StoreError) toast.error(error.message);
      else toast.error("บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง");
    }
  }

  /** Submit overlay (ATLA-951 B) — เลย์เออร์ยืนยันเดียวต่อการบันทึก แทนข้อความ inline + burst เดิม */
  const overlayContent: SaveConfirmContent | null = useMemo(() => {
    if (!saved) return null;
    return {
      icon: CheckCheck,
      title: "บันทึกแล้ว",
      body: (
        <>
          <p className="tnum mt-1 text-2xl font-bold text-accent">
            ฿{formatBaht(saved.amount, { decimals: true })}
          </p>
          <p className="mt-1 truncate text-sm font-semibold">{saved.note ?? "รายการ"}</p>
          <p className="mt-2 inline-flex rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
            {saved.category_name ?? "ไม่มีหมวด"}
          </p>
          {saved.date !== today ? (
            <p className="mt-2 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
              <CalendarClock className="size-3.5" strokeWidth={1.75} aria-hidden />
              จดไว้วัน {dateLabel(saved.date)}
            </p>
          ) : null}
        </>
      ),
    };
  }, [saved, today]);
  const dismissOverlay = useMemo(() => () => setSaved(null), []);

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
      <button
        type="button"
        onClick={() => void save()}
        className="mt-4 w-full rounded-full bg-primary py-4 text-center text-lg font-bold text-primary-foreground shadow-sm transition-transform active:scale-[0.98]"
      >
        บันทึก
      </button>
      <SaveConfirmOverlay
        content={overlayContent}
        onDismiss={dismissOverlay}
        saveKey={saved?.id}
      />
    </section>
  );
}
