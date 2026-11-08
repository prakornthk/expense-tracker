"use client";

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDownLeft, ArrowUpRight, Loader2, Pencil, ReceiptText, Trash2 } from "lucide-react";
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
import { TransactionForm, type TransactionFormValues } from "@/components/transaction-form";
import { formatThb } from "@/lib/format";
import type { Category, TransactionWithCategory } from "@/lib/types";

/** รายการทั้งหมด — แก้ไข/ลบรายการที่บันทึกแล้ว (ยังไม่มี dashboard ก็ตรวจจาก list นี้ได้) */
export default function TransactionsPage() {
  const [transactions, setTransactions] = useState<TransactionWithCategory[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<TransactionWithCategory | null>(null);
  const [editBusy, setEditBusy] = useState(false);
  const [deleting, setDeleting] = useState<TransactionWithCategory | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const refresh = useCallback(async () => {
    const [txResponse, categoryResponse] = await Promise.all([
      fetch("/api/transactions"),
      fetch("/api/categories"),
    ]);
    if (txResponse.ok) {
      setTransactions(await txResponse.json());
    } else {
      toast.error("โหลดรายการไม่สำเร็จ");
    }
    if (categoryResponse.ok) {
      setCategories(await categoryResponse.json());
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    // โหลดรายการครั้งแรกเมื่อเปิดหน้า — setState เกิดหลัง await
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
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
    setDeleteBusy(true);
    try {
      const response = await fetch(`/api/transactions/${deleting.id}`, {
        method: "DELETE",
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        toast.error(data?.error ?? "ลบรายการไม่สำเร็จ");
        return;
      }
      setTransactions((prev) => prev.filter((t) => t.id !== deleting.id));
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

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            ทั้งหมด ({transactions.length})
          </CardTitle>
          <CardDescription>เรียงจากวันที่ล่าสุดก่อน</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-10 text-muted-foreground">
              <Loader2 className="size-5 animate-spin" aria-hidden />
            </div>
          ) : transactions.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10 text-muted-foreground">
              <ReceiptText className="size-8" aria-hidden />
              <p className="text-sm">ยังไม่มีรายการ — จดด่วนจากแถบด้านบนได้เลย</p>
            </div>
          ) : (
            <ul className="divide-y">
              <AnimatePresence initial={false}>
                {transactions.map((transaction) => (
                  <motion.li
                    key={transaction.id}
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden"
                  >
                    <div className="flex items-center gap-3 py-3">
                      {transaction.type === "income" ? (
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
                        <p className="truncate text-sm font-medium">
                          {transaction.note || "(ไม่มีโน้ต)"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {transaction.date} •{" "}
                          {transaction.category_name ?? "ไม่มีหมวด"}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 text-sm font-semibold tabular-nums ${
                          transaction.type === "income"
                            ? "text-emerald-600"
                            : "text-foreground"
                        }`}
                      >
                        {transaction.type === "income" ? "+" : "−"}
                        {formatThb(transaction.amount)}
                      </span>
                      <div className="flex shrink-0 gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`แก้ไขรายการ ${transaction.note || transaction.id}`}
                          onClick={() => setEditing(transaction)}
                        >
                          <Pencil className="size-4" aria-hidden />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`ลบรายการ ${transaction.note || transaction.id}`}
                          className="text-destructive hover:text-destructive"
                          onClick={() => setDeleting(transaction)}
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
                `${deleting.type === "income" ? "รายรับ" : "รายจ่าย"} ${formatThb(
                  deleting.amount
                )} • ${deleting.date}${deleting.note ? ` • ${deleting.note}` : ""}`}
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
