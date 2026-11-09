"use client";

import { useEffect, useRef } from "react";
import { animate, useReducedMotion } from "framer-motion";
import { formatThb } from "@/lib/format";

/** ตัวเลขยอดเงินนับวิ่งจาก 0 → ค่าจริง (motion กลุ่ม ข) */
export function CountUp({
  satang,
  className,
  duration = 0.9,
}: {
  satang: number;
  className?: string;
  duration?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (reduceMotion) {
      node.textContent = formatThb(satang);
      return;
    }
    const controls = animate(0, satang, {
      duration,
      ease: "easeOut",
      onUpdate(value) {
        node.textContent = formatThb(value);
      },
    });
    return () => controls.stop();
  }, [satang, duration, reduceMotion]);

  return (
    <span ref={ref} className={className}>
      {formatThb(satang)}
    </span>
  );
}
