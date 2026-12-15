"use client";

/**
 * หน้าต่าง undo การลบ (ATLA-998 กลุ่ม 3 · ADR-0005) — กดลบ = ลบจริงใน DB ทันที + ตัดแถวออกจาก UI
 * ครบ 5s: หน้าต่างปิด (ลบค้างถาวร) · กดเลิกทำภายในเวลา: คืนแถวเดิมด้วย id เดิมครบทุก field
 * ลบจริงตั้งแต่กด = refresh/สลับแท็บ/ปิดเปิดใหม่กลาง window แล้วแถวไม่กลับ (AC กลุ่ม 3)
 * bar แสดงรายการลบล่าสุด · reduce-motion ไม่มีผล — undo เป็น functional requirement ไม่ใช่ decoration
 */
import { useCallback, useEffect, useRef, useState } from "react";

export const UNDO_WINDOW_MS = 5000;

export interface UndoEntry {
  id: string;
  label: string;
  /** เรียกทันทีตอนกดลบ — เขียนการลบลง DB จริง (refresh กลาง window = ลบค้าง) */
  commit: () => void;
  /** เรียกตอนกดเลิกทำภายใน 5s — คืนแถวเดิม (id/created_at ครบ) */
  undo: () => void;
}

export function useUndoDelete() {
  const [pending, setPending] = useState<UndoEntry[]>([]);
  const entries = useRef(new Map<string, UndoEntry>());
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  useEffect(
    () => () => {
      for (const timer of timers.current.values()) clearTimeout(timer);
    },
    []
  );

  const sync = useCallback(() => {
    setPending([...entries.current.values()]);
  }, []);

  const schedule = useCallback(
    (entry: UndoEntry) => {
      entry.commit();
      entries.current.set(entry.id, entry);
      sync();
      const timer = setTimeout(() => {
        timers.current.delete(entry.id);
        entries.current.delete(entry.id);
        sync();
      }, UNDO_WINDOW_MS);
      timers.current.set(entry.id, timer);
    },
    [sync]
  );

  /** เลิกทำรายการลบล่าสุด (หรือ id ที่ระบุ) — ยกเลิกเวลา แล้วคืนแถวเดิม */
  const undo = useCallback(
    (id?: string) => {
      const target = id ?? [...entries.current.keys()].at(-1);
      if (target === undefined) return;
      const entry = entries.current.get(target);
      const timer = timers.current.get(target);
      if (timer) clearTimeout(timer);
      timers.current.delete(target);
      entries.current.delete(target);
      sync();
      entry?.undo();
    },
    [sync]
  );

  return { pending, schedule, undo };
}
