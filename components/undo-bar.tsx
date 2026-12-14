"use client";

/**
 * Undo bar (ATLA-998 กลุ่ม 3) — แถบลอยเหนือ bottom nav หลังลบ: ข้อความ + ปุ่มเลิกทำ ค้าง 5s
 * หน้าเสียใจแวบเดียว ≤ 0.6s ในวงกลมซ้าย (มาสคอตจุดที่ 2) — อยู่ใน bar ไม่บัง/ไม่หน่วง interaction
 * role="status" — ประกาศการลบถึง screen reader · reduced-motion: opacity ล้วน undo ยังครบ
 */
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Undo2 } from "lucide-react";
import { MascotSadFace } from "@/components/mascot-faces";
import type { UndoEntry } from "@/components/undo-delete";

export function UndoBar({
  entry,
  onUndo,
}: {
  entry: UndoEntry | null;
  onUndo: () => void;
}) {
  const reduce = useReducedMotion();
  return (
    <AnimatePresence>
      {entry ? (
        <motion.div
          key={entry.id}
          role="status"
          className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+4.75rem)] z-40 px-4"
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16 }}
          animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
          transition={{ duration: 0.22, ease: "easeOut" }}
        >
          <div className="mx-auto flex w-full max-w-md items-center gap-3 rounded-full border hairline bg-card px-4 py-3 shadow-lg">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
              <motion.span
                className="inline-flex"
                initial={reduce ? false : { opacity: 0, scale: 0.5 }}
                animate={reduce ? { opacity: 1 } : { opacity: [0, 1, 1, 0], scale: [0.5, 1.1, 1, 0.9] }}
                transition={reduce ? { duration: 0.2 } : { duration: 0.6, times: [0, 0.3, 0.75, 1], ease: "easeOut" }}
              >
                <MascotSadFace className="size-5" />
              </motion.span>
            </span>
            <p className="min-w-0 flex-1 truncate text-sm font-semibold">{entry.label}</p>
            <button
              type="button"
              onClick={onUndo}
              className="flex shrink-0 items-center gap-1.5 rounded-full bg-accent-soft px-4 py-2 text-sm font-bold text-accent transition-transform active:scale-95"
            >
              <Undo2 className="size-4" strokeWidth={2} aria-hidden />
              เลิกทำ
            </button>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
