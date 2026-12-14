"use client";

/**
 * หน้าต่าง undo การลบ (ATLA-998 กลุ่ม 3 · ADR-0005) — กดลบ = ซ่อนแถวบนจอทันที + ตั้งเวลา 5s
 * ครบ 5s: commit ลบจริง (ถาวร) · กดเลิกทำภายในเวลา: แถวกลับครบทุก field (ไม่เคยถูกลบจริง)
 * bar แสดงรายการลบล่าสุด · ออกจากจอก่อนครบเวลา = ยกเลิกการลบ (ไม่มีข้อมูลสูญหายเฉียง)
 * reduce-motion ไม่มีผล — undo เป็น functional requirement ไม่ใช่ decoration
 */
import { useCallback, useEffect, useRef, useState } from "react";

export const UNDO_WINDOW_MS = 5000;

export interface UndoEntry {
  id: string;
  label: string;
  undo: () => void;
  commit: () => void;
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
      entries.current.set(entry.id, entry);
      sync();
      const timer = setTimeout(() => {
        timers.current.delete(entry.id);
        entries.current.delete(entry.id);
        sync();
        entry.commit();
      }, UNDO_WINDOW_MS);
      timers.current.set(entry.id, timer);
    },
    [sync]
  );

  /** เลิกทำรายการลบล่าสุด (หรือ id ที่ระบุ) — ยกเลิกเวลา แถวกลับทันที */
  const undo = useCallback(
    (id?: string) => {
      const target = id ?? [...entries.current.keys()].at(-1);
      if (target === undefined) return;
      const timer = timers.current.get(target);
      if (timer) clearTimeout(timer);
      timers.current.delete(target);
      entries.current.delete(target);
      sync();
    },
    [sync]
  );

  return { pending, schedule, undo };
}
