import { useEffect, useRef, useState } from "react";
import { Text, type TextProps } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

interface AnimatedNumberProps extends TextProps {
  value: number;
  /** ฟอร์แมตค่าที่แสดง เช่น formatThb — default: จำนวนเต็มคั่นพัน */
  format?: (value: number) => string;
  durationMs?: number;
}

/**
 * ตัวเลขยอดนับขึ้นแบบ animate เมื่อค่าเปลี่ยน ไม่กระโดด (AC4.3)
 * Reduce Motion → ขึ้นค่าใหม่ทันทีไม่มี animation (AC4.5)
 */
export function AnimatedNumber({
  value,
  format = (v) => Math.round(v).toLocaleString("en-US"),
  durationMs = 500,
  ...textProps
}: AnimatedNumberProps) {
  const reduceMotion = useReducedMotion();
  const [display, setDisplay] = useState(value);
  const fromRef = useRef(value);

  useEffect(() => {
    if (reduceMotion) {
      fromRef.current = value;
      setDisplay(value);
      return;
    }
    const from = fromRef.current;
    if (from === value) return;
    const startedAt = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - startedAt) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = from + (value - from) * eased;
      setDisplay(current);
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        fromRef.current = value;
      }
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      fromRef.current = value;
    };
  }, [value, durationMs, reduceMotion]);

  return <Text {...textProps}>{format(display)}</Text>;
}
