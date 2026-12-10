"use client";

/**
 * นับเลขขึ้น 0 → target (S3 ATLA-948 + สรุปเดือน EV รอบ 2) — hook กลางตามโน้ต Ash รอบ 1
 * easeOut 0.9 วิ; prefers-reduced-motion: ค่าเต็มทันที ไม่มีอนิเมชั่น
 */
import { animate, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";

export function useCountUp(target: number): number {
  const reduce = useReducedMotion();
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (reduce) return;
    const controls = animate(0, target, {
      duration: 0.9,
      ease: "easeOut",
      onUpdate: (v) => setValue(v),
    });
    return () => controls.stop();
  }, [target, reduce]);
  return reduce ? target : value;
}
