"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CloudOff,
  Loader2,
  Pencil,
  ReceiptText,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { TransactionForm, type TransactionFormValues } from "@/components/transaction-form";
import { displayQueuedQuick, removeFromQueue, QUEUE_SYNCED_EVENT, type QueuedEntry } from "@/lib/offline-queue";
import { useSyncQueue } from "@/lib/use-sync-queue";
import { formatThb } from "@/lib/format";
import type { Category, TransactionWithCategory } from "@/lib/types";

/** แถวในรายการ — pending = จด offline ยังรอ sync (ยังไม่มี id บน server) */
interface DisplayRow {
  key: string;
  tx: TransactionWithCategory;
  pending: QueuedEntry | null;
}

/** รายการทั้งหมด — แก้ไข/ลบรายการที่บันทึกแล้ว (ยังไม่มี dashboard ก็ตรวจจาก list นี้ได้) */
export default function TransactionsPage() {
  const [transactions, setTransactions] = useState<TransactionWithCategory[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const searchParams = useSearchParams();
  const uncategorizedOnly = searchParams.get("uncategorized") === "1";
  const [editing, setEditing] = useState<TransactionWithCategory | null>(null);
  const [editBusy, setEditBusy] = useState(false);
  const [deleting, setDeleting] = useState<DisplayRow | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const { pending, pendingCount, syncing } = useSyncQueue();

  const rows = useMemo<DisplayRow[]>(() => {
    const pendingRows: DisplayRow[] = pending.map((entry) => {
      const quick =
        entry.kind === "quick"
          ? displayQueuedQuick(entry)
          : { amount: entry.amount, note: entry.note ?? "" };
      const categoryName =
        entry.kind === "transaction" && entry.category_id !== null
          ? categories.find((c) => c.id === entry.category_id)?.name ?? null
          : null;
      return {
        key: entry.client_id,
        pending: entry,
        tx: {
          id: -1,
          amount: quick.amount,
          type: entry.type,
          category_id: entry.kind === "transaction" ? entry.category_id : null,
          date: entry.date,
          note: quick.note || null,
          client_id: entry.client_id,
          created_at: entry.created_at,
          updated_at: entry.created_at,
          category_name: categoryName,
        },
      };
    });
    const serverRows: DisplayRow[] = transactions.map((tx) => ({
      key: `tx-${tx.id}`,
      tx,
      pending: null,
    }));
    const allRows = [...pendingRows, ...serverRows].sort((a, b) => b.tx.date.localeCompare(a.tx.date));
    return uncategorizedOnly ? allRows.filter((row) => row.tx.category_id === null) : allRows;
  }, [pending, transactions, categories, uncategorizedOnly]);

  const refresh = useCallback(async () => {
    try {
      const [txResponse, categoryResponse] = await Promise.all([
        fetch("/api/transactions"),
        fetch("/api/categories"),
      ]);
      if (txResponse.ok) {
        setTransactions(await txResponse.json());
        setLoadError(false);
      } else {
        setLoadError(true);
        toast.error("โหลดรายการไม่สำเร็จ");
      }
      if (categoryResponse.ok) {
        setCategories(await categoryResponse.json());
      }
    } catch {
      // fetch เองพัง (offline/เครือข่าย) — เดิมโยน unhandled rejection แล้วค้าง spinner
      setLoadError(true);
      toast.error("โหลดรายการไม่สำเร็จ");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    // โหลดรายการครั้งแรกเมื่อเปิดหน้า — setState เกิดหลัง await
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
    // sync สำเร็จ → ดึงรายการใหม่จาก server (หน้านี้ fetch เอง client-side —
    // router.refresh() ที่ layout ไม่ครอบ list ของหน้านี้)
    const onSynced = () => void refresh();
    window.addEventListener(QUEUE_SYNCED_EVENT, onSynced);
    return () => window.removeEventListener(QUEUE_SYNCED_EVENT, onSynced);
  }, [refresh]);

  function toFormValues(transaction: TransactionWithCategory): TransactionFormValues {
    return {
      amountBaht: (transaction.amount / 100).toString(),
      note: transaction.note ?? "",
      date: transaction.date,
      type: transaction.type,
      categoryId: transaction.category_id === null ? "" : String(transaction.category_id),
    };
  }

  async function handleEdit(values: TransactionFormValues) {
    if (!editing) return;
    const amount = Math.round(Number.parseFloat(values.amountBaht.replace(/,/g, "")) * 100);
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error("กรุณาระบุจำนวนเงินเป็นจำนวนบวก");
      return;
    }
    setEditBusy(true);
    try {
      const response = await fetch(`/api/transactions/${editing.id}`, {
        method: "PATCH",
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
        toast.error(data?.error ?? "แก้ไขรายการไม่สำเร็จ");
        return;
      }
      setTransactions((prev) =>
        prev.map((t) => (t.id === editing.id ? data : t))
      );
      setEditing(null);
      toast.success("แก้ไขรายการแล้ว");
    } finally {
      setEditBusy(false);
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    // ยังรอ sync = ยังไม่มีบน server → ลบออกจากคิว local ได้เลย
    if (deleting.pending) {
      removeFromQueue(deleting.pending.client_id);
      toast.success("ลบรายการที่รอ sync แล้ว");
      setDeleting(null);
      return;
    }
    setDeleteBusy(true);
    try {
      const response = await fetch(`/api/transactions/${deleting.tx.id}`, {
        method: "DELETE",
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        toast.error(data?.error ?? "ลบรายการไม่สำเร็จ");
        return;
      }
      setTransactions((prev) => prev.filter((t) => t.id !== deleting.tx.id));
      toast.success("ลบรายการแล้ว");
      setDeleting(null);
    } finally {
      setDeleteBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">รายการ</h1>
        <p className="text-sm text-muted-foreground">
          รายรับ-รายจ่ายทั้งหมด — แก้ไขหรือลบได้จากแต่ละรายการ
        </p>
      </div>

      {pendingCount > 0 && (
        <div className="flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
          {syncing ? (
            <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden />
          ) : (
            <CloudOff className="size-4 shrink-0" aria-hidden />
          )}
          <span>
            {syncing
              ? "กำลัง sync รายการที่จดไว้…"
              : `${pendingCount} รายการรอ sync — จะอัปโหลดเองเมื่อกลับออนไลน์`}
          </span>
        </div>
      )}

      {uncategorizedOnly && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-sm">
          <span>
            กรองเฉพาะรายการที่ยังไม่มีหมวด ({rows.length} รายการ)
          </span>
          <Link
            href="/transactions"
            className="shrink-0 font-medium text-primary underline-offset-4 hover:underline"
          >
            ล้างตัวกรอง
          </Link>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">ทั้งหมด ({rows.length})</CardTitle>
          <CardDescription>เรียงจากวันที่ล่าสุดก่อน</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div role="status" className="flex items-center justify-center py-10 text-muted-foreground">
              <Loader2 className="size-5 animate-spin" aria-hidden />
            </div>
          ) : loadError ? (
            <div className="flex flex-col items-center gap-3 py-10 text-muted-foreground">
              <CloudOff className="size-8" aria-hidden />
              <p className="text-sm">โหลดรายการไม่สำเร็จ — ลองอีกครั้ง</p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setLoading(true);
                  void refresh();
                }}
              >
                ลองอีกครั้ง
              </Button>
            </div>
          ) : rows.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10 text-muted-foreground">
              <ReceiptText className="size-8" aria-hidden />
              <p className="text-sm">ยังไม่มีรายการ — จดด่วนจากแถบด้านบนได้เลย</p>
            </div>
          ) : (
            <ul className="divide-y">
              <AnimatePresence initial={false}>
                {rows.map((row) => (
                  <motion.li
                    key={row.key}
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden"
                  >
                    <div className="flex items-center gap-3 py-3">
                      {row.tx.type === "income" ? (
                        <ArrowDownLeft
                          className="size-5 shrink-0 text-emerald-600"
                          aria-label="รายรับ"
                        />
                      ) : (
                        <ArrowUpRight
                          className="size-5 shrink-0 text-destructive"
                          aria-label="รายจ่าย"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-2 truncate text-sm font-medium">
                          <span className="truncate">{row.tx.note || "(ไม่มีโน้ต)"}</span>
                          {row.pending && (
                            <span className="flex shrink-0 items-center gap-0.5 rounded border px-1 py-px text-[11px] font-normal text-muted-foreground">
                              <CloudOff className="size-3" aria-hidden />
                              รอ sync
                            </span>
                          )}
                        </p>
                        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          {row.tx.date} •{" "}
                          {row.tx.category_name ? (
                            <span>{row.tx.category_name}</span>
                          ) : (
                            <Badge variant="outline" className="h-4 px-1.5 text-[10px]">
                              ควรจัดหมวด
                            </Badge>
                          )}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 text-sm font-semibold tabular-nums ${
                          row.tx.type === "income"
                            ? "text-emerald-600"
                            : "text-foreground"
                        }`}
                      >
                        {row.tx.type === "income" ? "+" : "−"}
                        {formatThb(row.tx.amount)}
                      </span>
                      <div className="flex shrink-0 gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          disabled={row.pending !== null}
                          aria-label={`แก้ไขรายการ ${row.tx.note || row.tx.id}`}
                          onClick={() => setEditing(row.tx)}
                        >
                          <Pencil className="size-4" aria-hidden />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`ลบรายการ ${row.tx.note || row.tx.id}`}
                          className="text-destructive hover:text-destructive"
                          onClick={() => setDeleting(row)}
                        >
                          <Trash2 className="size-4" aria-hidden />
                        </Button>
                      </div>
                    </div>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </CardContent>
      </Card>

      {/* แก้ไขรายการ */}
      <Dialog
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>แก้ไขรายการ</DialogTitle>
            <DialogDescription>
              แก้จำนวนเงิน ประเภท หมวด วันที่ หรือโน้ตได้ — ถ้าเปลี่ยนหมวด
              ระบบจะจำ keyword ในโน้ตไว้ทายครั้งถัดไป
            </DialogDescription>
          </DialogHeader>
          {editing && (
            <TransactionForm
              key={editing.id}
              idPrefix="edit-tx"
              categories={categories}
              initial={toFormValues(editing)}
              busy={editBusy}
              submitLabel="บันทึกการแก้ไข"
              onSubmit={handleEdit}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* ยืนยันการลบ */}
      <Dialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>ลบรายการนี้?</DialogTitle>
            <DialogDescription>
              {deleting &&
                `${deleting.tx.type === "income" ? "รายรับ" : "รายจ่าย"} ${formatThb(
                  deleting.tx.amount
                )} • ${deleting.tx.date}${deleting.tx.note ? ` • ${deleting.tx.note}` : ""}${
                  deleting.pending ? " (ยังรอ sync อยู่ในเครื่องนี้)" : ""
                }`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleting(null)}
              className="flex-1 sm:flex-none"
            >
              ยกเลิก
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={deleteBusy}
              className="flex-1 sm:flex-none"
            >
              {deleteBusy ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : (
                "ลบรายการ"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
