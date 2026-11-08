"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDownLeft, ArrowUpRight, Loader2, SlidersHorizontal } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TransactionForm, type TransactionFormValues } from "@/components/transaction-form";
import { todayBangkok } from "@/lib/datetime";
import { formatThb } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Category, TransactionType } from "@/lib/types";

/**
 * แถบจดด่วน — ติดทุกหน้า: พิมพ์ `60 กาแฟ` + Enter = บันทึกทันที
 * default: ประเภท = รายจ่าย, วันที่ = วันนี้ (Asia/Bangkok) — สลับรายรับได้ก่อน Enter
 * ปุ่ม "ฟอร์มเต็ม" เปิดแก้วันที่/ประเภท/หมวดชัดเจนก่อนบันทึก
 */
export function QuickEntry() {
  const router = useRouter();
  const [text, setText] = useState("");
  const [type, setType] = useState<TransactionType>("expense");
  const [busy, setBusy] = useState(false);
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

  async function handleQuickSubmit(event: FormEvent) {
    event.preventDefault();
    const value = text.trim();
    if (!value || busy) return;
    setBusy(true);
    try {
      const response = await fetch("/api/quick-entry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: value, type }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        toast.error(data?.error ?? "บันทึกไม่สำเร็จ");
        return;
      }
      const label = data.type === "income" ? "รับ" : "จ่าย";
      const category = data.category_name ? ` • ${data.category_name}` : " • ไม่มีหมวด";
      toast.success(`บันทึกแล้ว: ${label} ${formatThb(data.amount)}${category}`);
      setText("");
      setType("expense");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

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
    setFullBusy(true);
    try {
      const response = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount,
          type: values.type,
          category_id: values.categoryId ? Number(values.categoryId) : null,
          date: values.date,
          note: values.note.trim() || null,
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        toast.error(data?.error ?? "บันทึกไม่สำเร็จ");
        return;
      }
      toast.success("บันทึกรายการแล้ว");
      setFullOpen(false);
      setFullValues({ amountBaht: "", note: "", date: "", type: "expense", categoryId: "" });
      router.refresh();
    } finally {
      setFullBusy(false);
    }
  }

  return (
    <section
      aria-label="จดด่วน"
      className="sticky top-14 z-10 border-b bg-background/95 backdrop-blur"
    >
      <div className="mx-auto w-full max-w-2xl px-4 py-3">
        <form onSubmit={handleQuickSubmit} className="flex items-center gap-2">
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
              <ArrowUpRight className="size-4 text-destructive" aria-hidden />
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
              <ArrowDownLeft className="size-4 text-emerald-600" aria-hidden />
              รับ
            </button>
          </div>
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="จดด่วน เช่น 60 กาแฟ"
            aria-label="จดรายการบรรทัดเดียว"
            enterKeyHint="send"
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
                  idPrefix="quick-full"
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
      </div>
    </section>
  );
}
