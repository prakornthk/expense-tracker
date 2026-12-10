"use client";

/**
 * S1 — อนิเมชั่นบันทึกสำเร็จ ตอนกดบันทึกบนจอ จด (ATLA-948; รอบ 2 ใช้ซ้ำบนจอ EV ด้วย)
 * เล่น 1 ครั้ง ~1.4 วิ แล้ว fade ออก — toast + ข้อความยืนยันเดิมคงตาม (ซ้อนได้)
 * parent ใส่ key ต่อครั้งที่บันทึก (mount ใหม่ = เล่นซ้ำทุกครั้ง)
 * JSON lazy-load ผ่าน hook กลาง (use-lottie-json) — รอ resolvedTheme ยืนก่อนโหลด
 * กัน dark fetch chunk light ฟรี (โน้ต Ash รอบ 1); reduced-motion: ไม่เล่น
 */
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Lottie } from "lottie-react";
import { useTheme } from "next-themes";
import { useCallback, useState } from "react";
import { useLottieJson } from "@/components/lottie/use-lottie-json";

export function SuccessBurst() {
  const reduce = useReducedMotion();
  const { resolvedTheme } = useTheme();
  const [visible, setVisible] = useState(true);
  const loader = useCallback(
    () =>
      resolvedTheme === "dark"
        ? import("@/components/lottie/success-dark.json")
        : import("@/components/lottie/success-light.json"),
    [resolvedTheme],
  );
  const data = useLottieJson(loader, !reduce && resolvedTheme !== undefined);

  if (reduce) return null;
  return (
    <AnimatePresence>
      {visible ? (
        <motion.div
          initial={false}
          exit={{ opacity: 0, transition: { duration: 0.18 } }}
          className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-3xl bg-card/50"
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
