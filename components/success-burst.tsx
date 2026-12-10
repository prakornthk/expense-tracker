"use client";

/**
 * S1 — อนิเมชั่นบันทึกสำเร็จ ตอนกดบันทึกบนจอ จด (ATLA-948)
 * เล่น 1 ครั้ง ~1.4 วิ แล้ว fade ออก — toast + ข้อความยืนยันเดิมคงตาม (ซ้อนได้)
 * parent ใส่ key ต่อครั้งที่บันทึก (mount ใหม่ = เล่นซ้ำทุกครั้ง)
 * JSON lazy-load แยกตามธีม (dynamic import — ไม่พอง main bundle)
 * prefers-reduced-motion: ไม่เล่น (R15 — ข้อความยืนยันเดิมยังแสดง)
 */
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Lottie } from "lottie-react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

export function SuccessBurst() {
  const reduce = useReducedMotion();
  const { resolvedTheme } = useTheme();
  const [data, setData] = useState<object | null>(null);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (reduce) return;
    let cancelled = false;
    void (resolvedTheme === "dark"
      ? import("@/components/lottie/success-dark.json")
      : import("@/components/lottie/success-light.json")
    ).then((m) => {
      if (!cancelled) setData(m.default);
    });
    return () => {
      cancelled = true;
    };
  }, [resolvedTheme, reduce]);

  if (reduce) return null;
  return (
    <AnimatePresence>
      {visible ? (
        <motion.div
          initial={false}
          exit={{ opacity: 0, transition: { duration: 0.18 } }}
          className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-3xl bg-card/70"
          aria-hidden
        >
          {data ? (
            <Lottie
              src={data}
              loop={false}
              autoplay
              subscriptions={{ complete: () => setVisible(false) }}
              className="size-32"
            />
          ) : null}
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
