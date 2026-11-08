"use client";

import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { Category, TransactionType } from "@/lib/types";

export interface TransactionFormValues {
  /** จำนวนเงินหน่วยบาท ตามที่พิมพ์ในช่อง เช่น "60" หรือ "45.50" */
  amountBaht: string;
  note: string;
  date: string;
  type: TransactionType;
  /** "" = ไม่มีหมวด */
  categoryId: string;
}

interface TransactionFormProps {
  categories: Category[];
  /** ค่าเริ่มต้น — ใช้ตอน mount เท่านั้น (เปลี่ยนรายการให้ remount ด้วย key) */
  initial: TransactionFormValues;
  submitLabel: string;
  busy: boolean;
  idPrefix: string;
  onSubmit: (values: TransactionFormValues) => void | Promise<void>;
}

const TYPE_OPTIONS: { value: TransactionType; label: string }[] = [
  { value: "expense", label: "รายจ่าย" },
  { value: "income", label: "รายรับ" },
];

/**
 * ฟอร์มเต็มของรายการ — ใช้ทั้ง "สร้างจากจดด่วน" และ "แก้ไขรายการเดิม"
 * แก้วันที่/ประเภท/หมวดได้ชัดเจนก่อนบันทึก
 */
export function TransactionForm({
  categories,
  initial,
  submitLabel,
  busy,
  idPrefix,
  onSubmit,
}: TransactionFormProps) {
  const [values, setValues] = useState<TransactionFormValues>(initial);

  function patch(change: Partial<TransactionFormValues>) {
    setValues((prev) => ({ ...prev, ...change }));
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void onSubmit(values);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label>ประเภท</Label>
        <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
          {TYPE_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => patch({ type: option.value })}
              className={cn(
                "h-9 rounded-md text-sm font-medium transition-colors",
                values.type === option.value
                  ? "bg-background shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${idPrefix}-amount`}>จำนวนเงิน (บาท)</Label>
        <Input
          id={`${idPrefix}-amount`}
          inputMode="decimal"
          value={values.amountBaht}
          onChange={(e) => patch({ amountBaht: e.target.value })}
          placeholder="เช่น 60 หรือ 45.50"
          required
          className="h-11 text-base"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${idPrefix}-note`}>โน้ต</Label>
        <Input
          id={`${idPrefix}-note`}
          value={values.note}
          onChange={(e) => patch({ note: e.target.value })}
          maxLength={500}
          placeholder="ว่างได้"
          className="h-11 text-base"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${idPrefix}-date`}>วันที่</Label>
        <Input
          id={`${idPrefix}-date`}
          type="date"
          value={values.date}
          onChange={(e) => patch({ date: e.target.value })}
          required
          className="h-11 text-base"
        />
      </div>
      <div className="space-y-2">
        <Label>หมวด</Label>
        <Select
          value={values.categoryId || "none"}
          onValueChange={(value) => patch({ categoryId: value === "none" ? "" : value })}
        >
          <SelectTrigger className="h-11 w-full text-base">
            <SelectValue placeholder="ไม่มีหมวด" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">ไม่มีหมวด</SelectItem>
            {categories.map((category) => (
              <SelectItem key={category.id} value={String(category.id)}>
                {category.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <Button type="submit" disabled={busy} className="h-11 w-full text-base">
        {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : submitLabel}
      </Button>
    </form>
  );
}
