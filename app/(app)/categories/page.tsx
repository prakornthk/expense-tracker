"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CloudOff, Loader2, Pencil, Plus, Tags, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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

interface Category {
  id: number;
  name: string;
  transaction_count: number;
}

const MAX_NAME_LENGTH = 100;

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [editName, setEditName] = useState("");
  const [deleting, setDeleting] = useState<Category | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/categories");
      if (response.ok) {
        setCategories(await response.json());
        setLoadError(false);
      } else {
        setLoadError(true);
        toast.error("โหลดหมวดไม่สำเร็จ");
      }
    } catch {
      // fetch เองพัง (offline/เครือข่าย) — เดิมโยน unhandled rejection แล้วค้าง spinner
      setLoadError(true);
      toast.error("โหลดหมวดไม่สำเร็จ");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    // โหลดรายการครั้งแรกเมื่อเปิดหน้า — setState เกิดหลัง await ไม่ใช่แบบ synchronous
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
  }, [refresh]);

  async function handleAdd(event: FormEvent) {
    event.preventDefault();
    const name = newName.trim();
    if (!name) return;
    setSaving(true);
    try {
      const response = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        toast.error(data?.error ?? "เพิ่มหมวดไม่สำเร็จ");
        return;
      }
      setCategories((prev) => [...prev, data]);
      setNewName("");
      setAddOpen(false);
      toast.success(`เพิ่มหมวด “${data.name}” แล้ว`);
    } finally {
      setSaving(false);
    }
  }

  function openEdit(category: Category) {
    setEditing(category);
    setEditName(category.name);
  }

  async function handleEdit(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    const name = editName.trim();
    if (!name) return;
    setSaving(true);
    try {
      const response = await fetch(`/api/categories/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        toast.error(data?.error ?? "แก้ไขหมวดไม่สำเร็จ");
        return;
      }
      setCategories((prev) =>
        prev.map((c) => (c.id === editing.id ? data : c))
      );
      setEditing(null);
      toast.success("แก้ไขหมวดแล้ว");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      const response = await fetch(`/api/categories/${deleting.id}`, {
        method: "DELETE",
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        toast.error(data?.error ?? "ลบหมวดไม่สำเร็จ");
        return;
      }
      setCategories((prev) => prev.filter((c) => c.id !== deleting.id));
      toast.success(`ลบหมวด “${deleting.name}” แล้ว (รายการเดิมยังอยู่ แต่ไม่มีหมวด)`);
      setDeleting(null);
    } finally {
      setDeleteBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">หมวด</h1>
          <p className="text-sm text-muted-foreground">
            เพิ่ม/แก้/ลบหมวดของรายรับ-รายจ่าย
          </p>
        </div>
        <Button onClick={() => setAddOpen(true)} className="h-10 gap-1.5">
          <Plus className="size-4" aria-hidden />
          เพิ่มหมวด
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            หมวดทั้งหมด ({categories.length})
          </CardTitle>
          <CardDescription>
            ลบหมวดจะไม่ลบรายการเดิม — รายการจะกลายเป็นไม่มีหมวด
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div role="status" className="flex items-center justify-center py-10 text-muted-foreground">
              <Loader2 className="size-5 animate-spin" aria-hidden />
            </div>
          ) : loadError ? (
            <div className="flex flex-col items-center gap-3 py-10 text-muted-foreground">
              <CloudOff className="size-8" aria-hidden />
              <p className="text-sm">โหลดหมวดไม่สำเร็จ — ลองอีกครั้ง</p>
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
          ) : categories.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10 text-muted-foreground">
              <Tags className="size-8" aria-hidden />
              <p className="text-sm">ยังไม่มีหมวด — กด “เพิ่มหมวด” เพื่อเริ่ม</p>
            </div>
          ) : (
            <ul className="divide-y">
              <AnimatePresence initial={false}>
                {categories.map((category) => (
                  <motion.li
                    key={category.id}
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden"
                  >
                    <div className="flex items-center justify-between gap-2 py-3">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{category.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {category.transaction_count > 0
                            ? `${category.transaction_count} รายการ`
                            : "ยังไม่มีรายการ"}
                        </p>
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`แก้ไขหมวด ${category.name}`}
                          onClick={() => openEdit(category)}
                        >
                          <Pencil className="size-4" aria-hidden />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`ลบหมวด ${category.name}`}
                          className="text-destructive hover:text-destructive"
                          onClick={() => setDeleting(category)}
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

      {/* เพิ่มหมวด */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>เพิ่มหมวดใหม่</DialogTitle>
            <DialogDescription>ตั้งชื่อหมวดสำหรับจัดกลุ่มรายการ</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAdd} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new-category-name">ชื่อหมวด</Label>
              <Input
                id="new-category-name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                maxLength={MAX_NAME_LENGTH}
                placeholder="เช่น ค่าเช่า, ค่าน้ำมัน"
                autoFocus
                required
                className="h-11 text-base"
              />
            </div>
            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setAddOpen(false)}
                className="flex-1 sm:flex-none"
              >
                ยกเลิก
              </Button>
              <Button type="submit" disabled={saving} className="flex-1 sm:flex-none">
                {saving ? <Loader2 className="size-4 animate-spin" aria-hidden /> : "เพิ่ม"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* แก้ไขหมวด */}
      <Dialog
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>แก้ไขหมวด</DialogTitle>
            <DialogDescription>
              เปลี่ยนชื่อหมวด “{editing?.name}”
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEdit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-category-name">ชื่อหมวดใหม่</Label>
              <Input
                id="edit-category-name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                maxLength={MAX_NAME_LENGTH}
                autoFocus
                required
                className="h-11 text-base"
              />
            </div>
            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditing(null)}
                className="flex-1 sm:flex-none"
              >
                ยกเลิก
              </Button>
              <Button type="submit" disabled={saving} className="flex-1 sm:flex-none">
                {saving ? <Loader2 className="size-4 animate-spin" aria-hidden /> : "บันทึก"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ยืนยันการลบ */}
      <Dialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>ลบหมวด “{deleting?.name}”?</DialogTitle>
            <DialogDescription>
              {deleting && deleting.transaction_count > 0
                ? `มี ${deleting.transaction_count} รายการในหมวดนี้ — รายการจะยังอยู่แต่ไม่มีหมวด`
                : "หมวดนี้ยังไม่มีรายการ"}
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
                "ลบหมวด"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
