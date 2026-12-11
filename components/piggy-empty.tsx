"use client";

/**
 * S2 — อนิเมชั่น idle กระปุกออมสิน แทน empty state เดิมที่นิ่ง (จอ รายการ, ATLA-948;
 * รอบ 2 ใช้ซ้ำ empty state ประวัติ EV) — เหรียญหล่นลงช่อง + ประกาย วนนุ่ม ๆ
 * ATLA-951 audit: เพิ่ม entrance fade/scale นุ่ม ๆ ให้กระปุกโผล่พร้อมจังหวะการ์ดอื่น
 * JSON lazy-load ผ่าน hook กลาง (use-lottie-json)
 * prefers-reduced-motion: หยุดเป็นภาพนิ่งเฟรมที่เหรียญพักบนช่อง
 */
import { motion, useReducedMotion } from "framer-motion";
import { Lottie, type LottieHandle } from "lottie-react";
import { useCallback, useEffect, useRef } from "react";
import { useLottieJson } from "@/components/lottie/use-lottie-json";

/** เฟรมที่เหรียญพักบนช่องเงิน + ประกาย — ภาพนิ่งโหมด reduced-motion (fr 60, op 121) */
const IDLE_FRAME = 70;

export function PiggyEmpty() {
  const reduce = useReducedMotion();
  const loadPiggy = useCallback(() => import("@/components/lottie/piggy.json"), []);
  const data = useLottieJson(loadPiggy);
  const player = useRef<LottieHandle | null>(null);

  useEffect(() => {
    if (reduce && player.current) {
      player.current.seek(IDLE_FRAME);
      player.current.pause();
    }
  }, [reduce, data]);

  return (
    <motion.span
      className="block h-32 w-32"
      aria-hidden
      initial={reduce ? false : { opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.35, ease: "easeOut" }}
    >
      {data ? (
        <Lottie
          src={data}
          loop={!reduce}
          autoplay={!reduce}
          lottieRef={player}
          className="h-full w-full"
        />
      ) : null}
    </motion.span>
  );
}
