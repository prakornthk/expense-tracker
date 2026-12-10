"use client";

/**
 * S2 — อนิเมชั่น idle กระปุกออมสิน แทน empty state เดิมที่นิ่ง (จอ รายการ, ATLA-948)
 * เหรียญหล่นลงช่อง + ประกาย วนนุ่ม ๆ — JSON lazy-load (dynamic import)
 * prefers-reduced-motion: หยุดเป็นภาพนิ่งเฟรมที่เหรียญพักบนช่อง
 */
import { useReducedMotion } from "framer-motion";
import { Lottie, type LottieHandle } from "lottie-react";
import { useEffect, useRef, useState } from "react";

/** เฟรมที่เหรียญพักบนช่องเงิน + ประกาย — ภาพนิ่งโหมด reduced-motion (fr 60, op 121) */
const IDLE_FRAME = 70;

export function PiggyEmpty() {
  const reduce = useReducedMotion();
  const [data, setData] = useState<object | null>(null);
  const player = useRef<LottieHandle | null>(null);

  useEffect(() => {
    let cancelled = false;
    void import("@/components/lottie/piggy.json").then((m) => {
      if (!cancelled) setData(m.default);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (reduce && player.current) {
      player.current.seek(IDLE_FRAME);
      player.current.pause();
    }
  }, [reduce, data]);

  return (
    <span className="block h-32 w-32" aria-hidden>
      {data ? (
        <Lottie
          src={data}
          loop={!reduce}
          autoplay={!reduce}
          lottieRef={player}
          className="h-full w-full"
        />
      ) : null}
    </span>
  );
}
