"use client";

/**
 * useCountUp — นับเลขขึ้น 0 → target ใหม่ทุกครั้งที่ target เปลี่ยน
 * (S3 ATLA-948 ใช้ใน day-counter, E4 ATLA-950 ใช้ในสรุปเดือน EV)
 * prefers-reduced-motion: แสดงค่าเต็มทันที ไม่มีอนิเมชั่น
 */
import { animate, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";

export function useCountUp(target: number, duration = 0.9): number {
  const reduce = useReducedMotion();
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (reduce) return;
    const controls = animate(0, target, {
      duration,
      ease: "easeOut",
      onUpdate: (v) => setValue(v),
    });
    return () => controls.stop();
  }, [target, reduce, duration]);
  return reduce ? target : value;
}
