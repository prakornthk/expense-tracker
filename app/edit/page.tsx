"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { toast } from "sonner";
import { TypeSegmented } from "@/components/quick-capture";
import { roundBaht } from "@/lib/amount";
import {
  createTransaction,
  deleteTransaction,
  getTransaction,
  listCategories,
  StoreError,
  updateTransaction,
  type Category,
  type TransactionType,
  type TransactionWithCategory,
} from "@/lib/local-store";

function EditForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const id = Number(searchParams.get("id"));
  const [tx, setTx] = useState<TransactionWithCategory | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [type, setType] = useState<TransactionType>("expense");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [tx, categories] = await Promise.all([getTransaction(id), listCategories()]);
      if (cancelled) return;
      if (!tx) {
        toast.error("ไม่พบรายการนี้");
        router.replace("/list");
        return;
      }
      setTx(tx);
      setCategories(categories);
      setType(tx.type);
      setAmount(String(tx.amount));
      setNote(tx.note ?? "");
      setCategoryId(tx.category_id);
      setLoaded(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [id, router]);

  async function save() {
    const amountValue = roundBaht(Number.parseFloat(amount.replace(/,/g, "")));
    if (!Number.isFinite(amountValue) || amountValue <= 0) {
      toast.error("จำนวนเงินต้องเป็นจำนวนบวก");
      return;
    }
    try {
      await updateTransaction(id, {
        amount: amountValue,
        type,
        category_id: categoryId,
        date: tx?.date ?? new Date().toISOString().slice(0, 10),
        note: note.trim() ? note.trim() : null,
      });
      toast.success("บันทึกแล้ว");
      router.push("/list");
    } catch (error) {
      if (error instanceof StoreError) toast.error(error.message);
      else toast.error("บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง");
    }
  }

  /*
   * ลบทันที + toast "เลิกทำ" คืนรายการจาก snapshot — แตะเดียวไม่หายถาวรอีก
   * (ATLA-822 polish: critique ข้อ 3 — ก่อนหน้านี้ลบถาวรทันทีไม่มี confirm/undo)
   * ลบทันทีแทนหน่วง เพราะ /list อ่านข้อมูลตอน mount ครั้งเดียว แถวต้องหายตรงจอ
   */
  async function remove() {
    if (!tx) return;
    const snapshot = tx;
    const deleted = await deleteTransaction(id);
    if (!deleted) {
      toast.error("ไม่พบรายการนี้");
      return;
    }
    toast.success(
      "ลบรายการแล้ว",
      {
        duration: 6000,
        action: {
          label: "เลิกทำ",
          onClick: () => {
            void (async () => {
              await createTransaction({
                amount: snapshot.amount,
                type: snapshot.type,
                category_id: snapshot.category_id,
                date: snapshot.date,
                note: snapshot.note,
                client_id: snapshot.client_id,
                created_at: snapshot.created_at,
              });
              toast.success("กู้คืนรายการแล้ว");
              // /list อ่านข้อมูลตอน mount เดียว — reload ให้แถวที่กู้คืนโผล่ทันตา
              // (SPA push ทิ้ง path แบบ /list ที่ static host ไม่มีไฟล์จริง — ชี้ .html)
              const path = window.location.pathname;
              if (path.startsWith("/list")) {
                window.location.href = path.endsWith(".html") ? path : `${path}.html`;
              }
            })();
          },
        },
      }
    );
    router.push("/list");
  }

  if (!loaded || !tx) {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 pb-10 pt-6" aria-hidden>
        <div className="skeleton h-10 w-48 rounded-full" />
        <div className="skeleton h-16 rounded-full" />
        <div className="skeleton h-16 rounded-2xl" />
        <div className="skeleton h-24 rounded-2xl" />
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 pb-28 pt-6">
      <header className="flex items-center justify-between">
        <h1 className="text-[28px] font-bold leading-none">แก้ไขรายการ</h1>
        <button
          type="button"
          onClick={() => router.push("/list")}
          className="-m-2 p-3 text-base text-muted-foreground transition-transform active:scale-95"
        >
          ปิด
        </button>
      </header>

      <div className="mt-5">
        <TypeSegmented value={type} onChange={setType} />
      </div>

      <input
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        inputMode="decimal"
        autoComplete="off"
        aria-label="จำนวนเงิน (บาท)"
        className="mt-4 w-full rounded-2xl border hairline bg-muted px-4 py-4 text-lg text-foreground outline-none transition-shadow focus-visible:ring-4 focus-visible:ring-ring"
      />
      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        rows={3}
        aria-label="โน้ต"
        className="mt-4 w-full resize-none rounded-2xl border hairline bg-muted px-4 py-4 text-lg text-foreground outline-none transition-shadow placeholder:text-muted-foreground focus-visible:ring-4 focus-visible:ring-ring"
        placeholder="โน้ต (ถ้ามี)"
      />

      <h2 className="mt-6 text-lg font-bold">หมวด</h2>
      <div className="mt-3 flex flex-wrap gap-2.5">
        {[{ id: null, name: "ไม่มีหมวด" }, ...categories].map((cat) => {
          const active = categoryId === cat.id;
          return (
            <button
              key={cat.id ?? "none"}
              type="button"
              aria-pressed={active}
              onClick={() => setCategoryId(cat.id)}
              className={`rounded-full border px-4 py-2.5 text-base transition-colors ${
                active
                  ? "border-accent bg-accent-soft font-semibold text-accent"
                  : "border-border bg-transparent text-foreground"
              }`}
            >
              {cat.name}
            </button>
          );
        })}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-10 bg-background/90 pb-[max(env(safe-area-inset-bottom),1rem)] pt-3 backdrop-blur">
        <div className="mx-auto flex w-full max-w-md items-center gap-4 px-4">
          <button
            type="button"
            onClick={() => void remove()}
            className="-m-2 shrink-0 p-3 text-lg font-bold text-destructive transition-transform active:scale-95"
          >
            ลบรายการ
          </button>
          <button
            type="button"
            onClick={() => void save()}
            className="flex-1 rounded-full bg-primary py-4 text-center text-lg font-bold text-primary-foreground shadow-sm transition-transform active:scale-[0.98]"
          >
            บันทึก
          </button>
        </div>
      </div>
    </main>
  );
}

export default function EditPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 pb-10 pt-6" aria-hidden>
          <div className="skeleton h-10 w-48 rounded-full" />
          <div className="skeleton h-64 rounded-3xl" />
        </main>
      }
    >
      <EditForm />
    </Suspense>
  );
}
