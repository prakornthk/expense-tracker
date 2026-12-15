"use client";

/**
 * Submit overlay สไตล์ SweetAlert (ATLA-951 ส่วน B) — แพทเทิร์นยืนยันเดียวทั้งจอ จด และ EV
 * หนึ่งเลย์เออร์ feedback ต่อการบันทึกหนึ่งครั้ง ไม่ซ้อนกับ toast/ข้อความอื่น
 * - เต็มจอ + backdrop หรี่ เห็นจอเดิมจาง ๆ · การ์ดเล็กกลาง: ไอคอน + ข้อความยืนยัน + สิ่งที่เพิ่งบันทึก
 * - ปิดเอง ~1.5 วิ แตะที่ไหนก็ได้เพื่อปิดก่อน (ไม่บังคับกด)
 * - role="status" (aria-live polite) — ข้อมูลที่เซฟประกาศถึง screen reader แทน live region เดิม
 * - prefers-reduced-motion: โผล่/หายด้วย opacity ล้วน ยังปิดเอง 1.5 วิ เท่าเดิม
 * content ต้องมาจาก useMemo (identity ใหม่ = รีเซ็ตตัวจับเวลาปิดอัตโนมัติ) · saveKey = id
 * ของรายการ (การ์ด mount ใหม่ต่อการบันทึก: เล่น entrance ซ้ำ + ประกาศซ้ำทุกครั้ง) — ตอน exit
 * AnimatePresence เก็บ element เดิมไว้ การ์ดจึงโชว์เนื้อหาเดิมจนจบ animation
 * มาสคอตจุดที่ 1 (ATLA-998): ยิ้มดีใจ badge มุมวงกลมไอคอน — เข้าพร้อม lifecycle เดิม ≤ 0.45s
 */
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useRef } from "react";
import { MascotHappyFace } from "@/components/mascot-faces";

const AUTO_CLOSE_MS = 1500;

export interface SaveConfirmContent {
  icon: LucideIcon;
  title: string;
  body: ReactNode;
}

export function SaveConfirmOverlay({
  content,
  onDismiss,
  saveKey,
}: {
  /** null = ปิด — object ใหม่ (identity ใหม่) = รีเซ็ตตัวจับเวลาปิดอัตโนมัติ */
  content: SaveConfirmContent | null;
  onDismiss: () => void;
  /** id ของรายการที่เพิ่งบันทึก — เปลี่ยนทุกครั้งที่บันทึกใหม่ */
  saveKey?: string | number;
}) {
  const reduce = useReducedMotion();
  const open = content !== null;

  const dismissRef = useRef(onDismiss);
  useEffect(() => {
    dismissRef.current = onDismiss;
  }, [onDismiss]);
  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => dismissRef.current(), AUTO_CLOSE_MS);
    return () => clearTimeout(timer);
  }, [open, content]);

  return (
    <AnimatePresence>
      {content ? (
        <motion.div
          key="save-confirm"
          className="fixed inset-0 z-50 flex items-center justify-center px-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          onClick={onDismiss}
        >
          <div className="absolute inset-0 bg-black/45" aria-hidden />
          <motion.div
            key={saveKey ?? "once"}
            role="status"
            className="relative w-full max-w-[280px] rounded-3xl border hairline bg-card px-6 pb-5 pt-7 text-center shadow-lg"
            initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.9, y: 10 }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 6 }}
            transition={{
              duration: 0.2,
              ease: "easeOut",
              ...(reduce
                ? {}
                : {
                    scale: { type: "spring", stiffness: 380, damping: 26 },
                    y: { type: "spring", stiffness: 380, damping: 26 },
                  }),
            }}
          >
            <span className="relative mx-auto flex size-16 items-center justify-center rounded-full bg-accent-soft">
              <content.icon className="size-8 text-accent" strokeWidth={2} aria-hidden />
              <motion.span
                className="absolute -bottom-1 -right-1 flex size-6 items-center justify-center rounded-full border hairline bg-card"
                initial={reduce ? false : { opacity: 0, scale: 0.4, rotate: -12 }}
                animate={reduce ? { opacity: 1 } : { opacity: 1, scale: 1, rotate: 0 }}
                transition={
                  reduce
                    ? { duration: 0.2 }
                    : { duration: 0.28, delay: 0.12, ease: "easeOut" }
                }
                aria-hidden
              >
                <MascotHappyFace className="size-4 text-accent" />
              </motion.span>
            </span>
            <p className="mt-3 text-lg font-bold">{content.title}</p>
            {content.body}
            <p className="mt-4 text-xs text-muted-foreground">แตะที่ไหนก็ได้เพื่อปิด</p>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
