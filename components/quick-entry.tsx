"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDownLeft, ArrowUpRight, Check, Loader2, SlidersHorizontal } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TransactionForm, type TransactionFormValues } from "@/components/transaction-form";
import { todayBangkok } from "@/lib/datetime";
import { formatThb } from "@/lib/format";
import { enqueueEntry, newClientId, syncQueue } from "@/lib/offline-queue";
import { readQuickPrefill } from "@/lib/quick-prefill";
import { cn } from "@/lib/utils";
import type { Category, TransactionType } from "@/lib/types";

/**
 * แถบจดด่วน — ติดทุกหน้า: พิมพ์ `60 กาแฟ` + Enter = บันทึกทันที (flow เดิม ห้ามพัง)
 * default: ประเภท = รายจ่าย, วันที่ = วันนี้ (Asia/Bangkok) — สลับรายรับได้ก่อน Enter
 * FAB มุมขวาล่างเปิดจดด่วนชุดเดียวกันใน bottom sheet (ลากนิ้วปิดได้)
 */

/** โลจิกจดด่วน shared ระหว่างแถบบน + bottom sheet จาก FAB */
function useQuickEntry(onSaved?: () => void) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [type, setType] = useState<TransactionType>("expense");
  const [busy, setBusy] = useState(false);
  const [savedAt, setSavedAt] = useState(0);
  const savedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (savedTimer.current) clearTimeout(savedTimer.current);
    };
  }, []);

  // deep-link จาก iOS Shortcut: /quick?text=60%20กาแฟ — pre-fill ครั้งเดียวตอนเปิด
  // ไม่มี auto-submit: ผู้ใช้ยังกดบันทึกเอง และ parse/keyword learning เกิดตอนบันทึกเหมือนพิมพ์เอง
  useEffect(() => {
    const prefill = readQuickPrefill(window.location.pathname, window.location.search);
    if (!prefill.text && !prefill.type) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (prefill.text) setText(prefill.text);
    if (prefill.type) setType(prefill.type);
    // ใช้ครั้งเดียว — เคลียร์ param ออกจาก URL (replaceState ไม่ trigger navigation)
    // กัน pre-fill ตัวเดิมกลับมาเมื่อ reload หลังบันทึกแล้ว
    window.history.replaceState(null, "", window.location.pathname);
  }, []);

  const finishSaved = useCallback(() => {
    setText("");
    setType("expense");
    setBusy(false);
    setSavedAt(Date.now());
    if (savedTimer.current) clearTimeout(savedTimer.current);
    savedTimer.current = setTimeout(() => setSavedAt(0), 1300);
    onSaved?.();
    // offline ไม่ refresh — RSC fetch พังจะกลายเป็น hard reload ทั้งหน้า
    // (รายการรอ sync โชว์จาก queue-changed event อยู่แล้ว, จะ refresh อีกทีตอน sync สำเร็จ)
    if (navigator.onLine) router.refresh();
    // จด offline เมื่อกี้ → ลอง sync ทันที (ออนไลน์อยู่แล้วจะขึ้นเลย, ยัง offline ตัวนี้ตกไปเอง)
    void syncQueue();
  }, [onSaved, router]);

  const submit = useCallback(
    async (event?: FormEvent) => {
      event?.preventDefault();
      const value = text.trim();
      if (!value || busy) return false;
      setBusy(true);
      // client_id ทุกครั้ง — จด offline แล้ว sync ส่งซ้ำได้โดยไม่เกิดรายการซ้ำ
      const clientId = newClientId();
      const date = todayBangkok();
      const createdAt = new Date().toISOString();
      let response: Response;
      try {
        response = await fetch("/api/quick-entry", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: value, type, client_id: clientId }),
        });
      } catch {
        // เน็ตหลุด → เก็บในคิว local แล้ว sync เองเมื่อออนไลน์ (flow เดิมไม่ต้องกดซ้ำ)
        enqueueEntry({
          kind: "quick",
          client_id: clientId,
          text: value,
          type,
          date,
          created_at: createdAt,
        });
        toast.success("บันทึกไว้ในเครื่องแล้ว — จะ sync ขึ้นเองเมื่อกลับออนไลน์");
        finishSaved();
        return true;
      }
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        toast.error(data?.error ?? "บันทึกไม่สำเร็จ");
        setBusy(false);
        return false;
      }
      const label = data.type === "income" ? "รับ" : "จ่าย";
      const category = data.category_name ? ` • ${data.category_name}` : " • ไม่มีหมวด";
      toast.success(`บันทึกแล้ว: ${label} ${formatThb(data.amount)}${category}`);
      finishSaved();
      return true;
    },
    [text, busy, type, finishSaved]
  );

  return { text, setText, type, setType, busy, savedAt, submit };
}

/** spring checkmark ลอยกลางจอตอนบันทึกสำเร็จ (motion กลุ่ม ก) */
function SpringCheckmark({ show }: { show: boolean }) {
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0, scale: 0.2 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.6 }}
          transition={{ type: "spring", stiffness: 520, damping: 18 }}
          className="pointer-events-none fixed inset-x-0 top-[38%] z-50 flex justify-center"
          aria-hidden
        >
          <span className="income-tint flex size-20 items-center justify-center rounded-full shadow-lg backdrop-blur">
            <Check className="size-10" strokeWidth={3} />
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

interface QuickEntryFieldsProps {
  entry: ReturnType<typeof useQuickEntry>;
  autoFocus?: boolean;
  idPrefix: string;
}

/** ส่วน UI จดด่วน (toggle รับ/จ่าย + ช่องบรรทัดเดียว + บันทึก + ฟอร์มเต็ม) */
function QuickEntryFields({ entry, autoFocus, idPrefix }: QuickEntryFieldsProps) {
  const router = useRouter();
  const { text, setText, type, setType, busy, savedAt, submit } = entry;
  const [fullOpen, setFullOpen] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [fullBusy, setFullBusy] = useState(false);
  const [fullValues, setFullValues] = useState<TransactionFormValues>({
    amountBaht: "",
    note: "",
    date: "",
    type: "expense",
    categoryId: "",
  });

  const loadCategories = useCallback(async () => {
    const response = await fetch("/api/categories");
    if (response.ok) {
      setCategories(await response.json());
    }
  }, []);

  useEffect(() => {
    if (!fullOpen) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadCategories();
  }, [fullOpen, loadCategories]);

  function openFullForm() {
    setFullValues({
      amountBaht: "",
      note: "",
      date: todayBangkok(),
      type,
      categoryId: "",
    });
    setFullOpen(true);
  }

  async function handleFullSubmit(values: TransactionFormValues) {
    const amount = Math.round(Number.parseFloat(values.amountBaht.replace(/,/g, "")) * 100);
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error("กรุณาระบุจำนวนเงินเป็นจำนวนบวก");
      return;
    }
    const payload = {
      amount,
      type: values.type,
      category_id: values.categoryId ? Number(values.categoryId) : null,
      date: values.date,
      note: values.note.trim() || null,
    };
    const clientId = newClientId();
    setFullBusy(true);
    let response: Response;
    try {
      response = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, client_id: clientId }),
      });
    } catch {
      enqueueEntry({
        kind: "transaction",
        client_id: clientId,
        ...payload,
        created_at: new Date().toISOString(),
      });
      toast.success("บันทึกไว้ในเครื่องแล้ว — จะ sync ขึ้นเองเมื่อกลับออนไลน์");
      setFullBusy(false);
      setFullOpen(false);
      setFullValues({ amountBaht: "", note: "", date: "", type: "expense", categoryId: "" });
      // offline ไม่ refresh — RSC fetch พังจะกลายเป็น hard reload ทั้งหน้า
      if (navigator.onLine) router.refresh();
      void syncQueue();
      return;
    }
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      toast.error(data?.error ?? "บันทึกไม่สำเร็จ");
      setFullBusy(false);
      return;
    }
    setFullBusy(false);
    toast.success("บันทึกรายการแล้ว");
    setFullOpen(false);
    setFullValues({ amountBaht: "", note: "", date: "", type: "expense", categoryId: "" });
    router.refresh();
    void syncQueue();
  }

  return (
    <>
      <SpringCheckmark show={savedAt > 0} />
      <form onSubmit={(e) => void submit(e)} className="flex items-center gap-2">
        <div className="grid shrink-0 grid-cols-2 gap-0.5 rounded-lg bg-muted p-0.5">
          <button
            type="button"
            aria-pressed={type === "expense"}
            onClick={() => setType("expense")}
            className={cn(
              "flex h-9 items-center gap-1 rounded-md px-2.5 text-sm font-medium transition-colors",
              type === "expense"
                ? "bg-background shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <ArrowUpRight className="expense-tint size-4 rounded-full" aria-hidden />
            จ่าย
          </button>
          <button
            type="button"
            aria-pressed={type === "income"}
            onClick={() => setType("income")}
            className={cn(
              "flex h-9 items-center gap-1 rounded-md px-2.5 text-sm font-medium transition-colors",
              type === "income"
                ? "bg-background shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <ArrowDownLeft className="income-tint size-4 rounded-full" aria-hidden />
            รับ
          </button>
        </div>
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="จดด่วน เช่น 60 กาแฟ"
          aria-label="จดรายการบรรทัดเดียว"
          enterKeyHint="send"
          autoFocus={autoFocus}
          className="h-11 flex-1 text-base"
        />
        <Button type="submit" disabled={busy || !text.trim()} className="h-11 gap-1.5">
          {busy ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : (
            <ArrowUpRight className="size-4" aria-hidden />
          )}
          บันทึก
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={fullOpen ? "ปิดฟอร์มเต็ม" : "เปิดฟอร์มเต็ม"}
          aria-expanded={fullOpen}
          onClick={() => (fullOpen ? setFullOpen(false) : openFullForm())}
          className="h-11 w-11 shrink-0 text-muted-foreground"
        >
          <SlidersHorizontal className="size-4" aria-hidden />
        </Button>
      </form>
      <AnimatePresence initial={false}>
        {fullOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="pt-4">
              <TransactionForm
                idPrefix={idPrefix}
                categories={categories}
                initial={fullValues}
                busy={fullBusy}
                submitLabel="บันทึกรายการ"
                onSubmit={handleFullSubmit}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

/** แถบจดด่วนติดด้านบนทุกหน้า (flow เดิม) */
export function QuickEntry() {
  const entry = useQuickEntry();
  return (
    <section
      aria-label="จดด่วน"
      className="sticky z-10 border-b bg-background/95 backdrop-blur top-[calc(3.5rem+env(safe-area-inset-top))] md:top-14"
    >
      <div className="mx-auto w-full max-w-2xl px-4 py-3 safe-x">
        <QuickEntryFields entry={entry} idPrefix="quick-full" />
      </div>
    </section>
  );
}

/** จดด่วนใน bottom sheet ที่เปิดจาก FAB — ชุดโลจิกเดียวกับแถบบน */
export function QuickEntrySheetContent() {
  const entry = useQuickEntry();
  return (
    <div className="px-4 pb-2 safe-x">
      <QuickEntryFields entry={entry} idPrefix="sheet-full" autoFocus />
    </div>
  );
}
