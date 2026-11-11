import { useEffect, useRef, useState } from "react";
import { Text, type StyleProp, type TextStyle } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import { formatThb } from "@/lib/types";
import { fontFamilies, tabularNums, typography } from "@/theme/typography";
import { useAppTheme } from "@/theme/ThemeProvider";

/** นับขึ้นแบบ animate เมื่อค่าเปลี่ยน (motion budget ข้อ 2) — Reduce Motion ข้ามไปค่าใหม่ทันที */
function useCountUp(target: number, enabled: boolean): number {
  const reduceMotion = useReducedMotion();
  const active = enabled && !reduceMotion;
  const [display, setDisplay] = useState(target);
  const fromRef = useRef(target);

  useEffect(() => {
    if (!active) {
      fromRef.current = target;
      return;
    }
    const from = fromRef.current;
    if (from === target) return;
    const startedAt = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - startedAt) / 500);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(from + (target - from) * eased);
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        fromRef.current = target;
      }
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
    };
  }, [target, active]);

  return active ? display : target;
}

interface AmountTextProps {
  /** หน่วยสตางค์ */
  satang: number;
  /** hero — ตัวเลขใหญ่ 40px หนา 700 (พระเอกของจอ); ไม่ใส่ = แถวขนาด body */
  hero?: boolean;
  /** นับขึ้นเมื่อค่าเปลี่ยน (ใช้กับ hero) */
  animate?: boolean;
  color?: string;
  /** ซ่อนทศนิยม (ยอดสรุปไม่มีสตางค์) */
  noDecimals?: boolean;
  style?: StyleProp<TextStyle>;
}

/**
 * จำนวนเงิน THB — tabular-nums ทุกที่, "฿" และทศนิยมจางกว่าตัวเลข (fine details ATLA-639)
 * รูปแบบจาก formatThb เดิม "฿1,234.56" — แยก markup เพื่อจัดลำดับชั้นตัวเลข
 */
export function AmountText({ satang, hero = false, animate = false, color, noDecimals = false, style }: AmountTextProps) {
  const { palette } = useAppTheme();
  const current = useCountUp(satang, animate);
  const formatted = formatThb(Math.round(current));
  // "฿1,234.56" → [สัญลักษณ์][ตัวเลข][ทศนิยม]
  const match = /^([^0-9]*)([\d,]+)(\.\d+)?$/.exec(formatted);
  const symbol = match?.[1] ?? "";
  const integer = match?.[2] ?? formatted;
  const decimals = noDecimals ? "" : match?.[3] ?? "";

  const base: TextStyle = hero
    ? { ...typography.hero, color: color ?? palette.foreground }
    : { ...typography.body, fontFamily: fontFamilies.semibold, color: color ?? palette.foreground };
  const faintColor = hero ? palette.mutedForeground : color ?? palette.foreground;

  return (
    <Text style={[base, tabularNums, style]}>
      {symbol ? <Text style={{ color: faintColor }}>{symbol}</Text> : null}
      <Text>{integer}</Text>
      {decimals ? <Text style={{ color: faintColor }}>{decimals}</Text> : null}
    </Text>
  );
}
