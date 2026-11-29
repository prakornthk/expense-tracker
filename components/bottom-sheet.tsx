"use client";

import { useEffect, useRef } from "react";
import { AnimatePresence, motion, type PanInfo } from "framer-motion";

/**
 * Bottom sheet ลากนิ้วปิดได้ (motion กลุ่ม ค) — ลากลง >120px หรือเร็วพอจะปัดปิด
 * trap focus ใน dialog + lock scroll เบื้องหลัง + restore focus ตอนปิด (a11y)
 */
export function BottomSheet({
  open,
  onClose,
  label,
  children,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  children: React.ReactNode;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    // จำตัวที่ focus ล่าสุด "นอก" dialog เสมอ — React autoFocus ของ input ใน sheet
    // รันก่อน effect เปิด ทำให้ document.activeElement ตอนนั้นอยู่ใน dialog แล้ว
    const onDocFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement;
      // เช็คผ่าน DOM ไม่ใช่ ref — React autoFocus ยิง focusin ตอน ref ยังไม่ attach
      if (!target.closest('[role="dialog"]')) {
        restoreFocusRef.current = target;
      }
    };
    document.addEventListener("focusin", onDocFocusIn);
    return () => document.removeEventListener("focusin", onDocFocusIn);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key !== "Tab") return;
      // trap Tab ให้วนใน sheet — ไม่หลุดไป focus ของหน้าเบื้องหลัง
      const dialog = dialogRef.current;
      if (!dialog) return;
      const focusables = dialog.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || !dialog.contains(active))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !dialog.contains(active))) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    if (dialog && !dialog.contains(document.activeElement)) {
      // React autoFocus (input จดด่วน) จบก่อน effect นี้ — ถ้าโดนย้ายแล้วไม่แตะ
      // ไม่งั้น focus ตัว focusable แรกใน dialog (สุดท้ายคือตัว dialog เอง)
      const first = dialog.querySelector<HTMLElement>(
        'input, textarea, select, button, a[href], [tabindex]:not([tabindex="-1"])'
      );
      (first ?? dialog).focus();
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
      restoreFocusRef.current?.focus();
      restoreFocusRef.current = null;
    };
  }, [open]);

  function handleDragEnd(_: unknown, info: PanInfo) {
    if (info.offset.y > 120 || info.velocity.y > 550) onClose();
  }

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-black/45"
            aria-hidden
          />
          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-label={label}
            tabIndex={-1}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 380, damping: 34 }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={handleDragEnd}
            className="fixed inset-x-0 bottom-0 z-50 mx-auto w-full max-w-2xl rounded-t-2xl border-t bg-card pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-2xl safe-x"
          >
            <div className="flex justify-center pt-2.5 pb-1">
              <span className="h-1.5 w-10 rounded-full bg-muted-foreground/30" aria-hidden />
            </div>
            {children}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
