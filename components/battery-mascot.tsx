"use client";

/**
 * มาสคอตแบตเตอรี่ 3 สต็อต ประจำจอ EV (ATLA-951 ส่วน A) — Concept A ของ Design
 * (มติเจ้าของ 2026-12-10): ทรงกระบอกตัวนุ่ม มีหน้า มือ ขา
 * - Idle — ยืนเอียง แกว่งนุ่ม ๆ + กระพริบตา วนตลอด
 * - Charging — นอนราบ เสียบสาย ตาประกายดาว + ประกายระเบียบ (parent จับเวลา ~2 วิ แล้วกลับ idle)
 * - Empty — นอนขดหลับ หุบ (แทน empty state ประวัติ EV เดิม)
 * วาดเป็น SVG ในตัว — ขยับด้วย transform/scale/rotate/opacity ล้วน ไม่มี path-morph
 * palette ตามชีต (#047857 / #34d399 / #046e3b / #ecfdf5 / #111827) เดิมทั้ง light/dark
 * prefers-reduced-motion: ทุกสต็อตหยุดเป็น pose นิ่ง — charging ไม่เล่น (parent ส่ง idle แทน)
 */
import { AnimatePresence, motion } from "framer-motion";

export type MascotMode = "idle" | "charging" | "empty";

const OUTLINE = "#046e3b";
const BODY = "#34d399";
const DEEP = "#047857";
const MINT = "#ecfdf5";
const INK = "#111827";

type PoseProps = { reduce: boolean };

/* ---------- Idle — ยืนเอียง แกว่ง + กระพริบตา ---------- */
function IdlePose({ reduce }: PoseProps) {
  return (
    <g transform="rotate(-10 80 130)">
      <ellipse cx="80" cy="142" rx="36" ry="6.5" fill={DEEP} opacity={0.12} />
      <motion.g
        style={{ transformBox: "fill-box", originX: 0.5, originY: 1 }}
        {...(reduce
          ? {}
          : {
              animate: { rotate: [-4, 3.5, -4] },
              transition: { duration: 2.8, repeat: Infinity, ease: "easeInOut" as const },
            })}
      >
        {/* ขา */}
        <rect x="57" y="128" width="15" height="11" rx="5" fill={DEEP} stroke={OUTLINE} strokeWidth={3} />
        <rect x="88" y="128" width="15" height="11" rx="5" fill={DEEP} stroke={OUTLINE} strokeWidth={3} />
        {/* ฝาบน */}
        <rect x="66" y="15" width="28" height="14" rx="6" fill={DEEP} stroke={OUTLINE} strokeWidth={3} />
        {/* ตัว */}
        <rect x="46" y="27" width="68" height="104" rx="20" fill={BODY} stroke={OUTLINE} strokeWidth={3.5} />
        <clipPath id="m-idle-body">
          <rect x="46" y="27" width="68" height="104" rx="20" />
        </clipPath>
        <g clipPath="url(#m-idle-body)">
          <rect x="46" y="80" width="68" height="51" fill={DEEP} opacity={0.28} />
          <path
            d="M46 80 Q62 72 80 79 T114 77"
            stroke={OUTLINE}
            strokeWidth={2.5}
            fill="none"
            opacity={0.6}
          />
        </g>
        {/* วาบแสง */}
        <rect x="53" y="34" width="10" height="22" rx="5" fill={MINT} opacity={0.55} />
        {/* มือ */}
        <rect x="60" y="62" width="10" height="17" rx="5" fill={BODY} stroke={OUTLINE} strokeWidth={3} transform="rotate(18 65 70)" />
        <rect x="90" y="62" width="10" height="17" rx="5" fill={BODY} stroke={OUTLINE} strokeWidth={3} transform="rotate(-18 95 70)" />
        {/* หน้า — กระพริบตา */}
        <motion.g
          style={{ transformBox: "fill-box", originX: 0.5, originY: 0.5 }}
          {...(reduce
            ? {}
            : {
                animate: { scaleY: [1, 1, 0.08, 1] },
                transition: {
                  duration: 3.6,
                  repeat: Infinity,
                  ease: "easeInOut" as const,
                  times: [0, 0.9, 0.94, 1],
                },
              })}
        >
          <circle cx="70" cy="54" r="4.2" fill={INK} />
          <circle cx="90" cy="54" r="4.2" fill={INK} />
        </motion.g>
        <path d="M74 64 Q80 69 86 64" stroke={INK} strokeWidth={2.5} fill="none" strokeLinecap="round" />
      </motion.g>
    </g>
  );
}

/* ---------- Charging — นอนราบ เสียบสาย ตาประกายดาว ---------- */
function Star({ cx, cy, r, fill }: { cx: number; cy: number; r: number; fill: string }) {
  return (
    <path
      d={`M${cx} ${cy - r} L${cx + r * 0.3} ${cy - r * 0.3} L${cx + r} ${cy} L${cx + r * 0.3} ${cy + r * 0.3} L${cx} ${cy + r} L${cx - r * 0.3} ${cy + r * 0.3} L${cx - r} ${cy} L${cx - r * 0.3} ${cy - r * 0.3} Z`}
      fill={fill}
    />
  );
}

function ChargingPose({ reduce }: PoseProps) {
  return (
    <motion.g
      {...(reduce
        ? {}
        : {
            animate: { y: [0, -2.5, 0] },
            transition: { duration: 0.9, repeat: Infinity, ease: "easeInOut" as const },
          })}
    >
      <ellipse cx="84" cy="133" rx="52" ry="7" fill={DEEP} opacity={0.12} />
      {/* ขา */}
      <rect x="62" y="120" width="13" height="10" rx="4.5" fill={DEEP} stroke={OUTLINE} strokeWidth={3} />
      <rect x="102" y="120" width="13" height="10" rx="4.5" fill={DEEP} stroke={OUTLINE} strokeWidth={3} />
      {/* สายไฟ + ปลั๊ก + ฝาปลาย */}
      <path d="M0 96 Q16 98 24 92" stroke={DEEP} strokeWidth={5} fill="none" strokeLinecap="round" />
      <rect x="20" y="84" width="16" height="18" rx="4" fill={DEEP} stroke={OUTLINE} strokeWidth={3} />
      <rect x="34" y="78" width="12" height="30" rx="5" fill={DEEP} stroke={OUTLINE} strokeWidth={3} />
      {/* ตัวนอนราบ */}
      <rect x="44" y="64" width="96" height="58" rx="22" fill={BODY} stroke={OUTLINE} strokeWidth={3.5} />
      <clipPath id="m-charge-body">
        <rect x="44" y="64" width="96" height="58" rx="22" />
      </clipPath>
      <g clipPath="url(#m-charge-body)">
        <rect x="44" y="94" width="96" height="28" fill={DEEP} opacity={0.28} />
        <path d="M44 94 Q66 87 92 93 T140 91" stroke={OUTLINE} strokeWidth={2.5} fill="none" opacity={0.6} />
      </g>
      {/* สัญลักษณ์ฟ้าผ่า */}
      <path
        d="M84 70 L74 88 L81 88 L77 100 L91 84 L84 84 L90 70 Z"
        fill={MINT}
        stroke={OUTLINE}
        strokeWidth={2}
        strokeLinejoin="round"
      />
      {/* ตาประกายดาว */}
      <g stroke={INK} strokeWidth={1.8} strokeLinejoin="round">
        <Star cx={108} cy={84} r={7} fill="#ffffff" />
        <Star cx={127} cy={84} r={7} fill="#ffffff" />
      </g>
      {/* ปากอิ่มใจ */}
      <path d="M112 96 Q117.5 104 123 96 Z" fill={INK} />
      {/* ประกายเหนือหัว */}
      <motion.g
        {...(reduce
          ? {}
          : {
              animate: { scale: [0.5, 1.15, 1], opacity: [0, 1, 0.9] },
              transition: { duration: 1.3, repeat: Infinity, repeatDelay: 0.5, ease: "easeOut" as const },
            })}
        style={{ transformBox: "fill-box", originX: 0.5, originY: 0.5 }}
      >
        <Star cx={130} cy={44} r={9} fill={BODY} />
      </motion.g>
      <motion.g
        {...(reduce
          ? {}
          : {
              animate: { scale: [0.5, 1.1, 1], opacity: [0, 1, 0.9] },
              transition: { duration: 1.3, repeat: Infinity, repeatDelay: 0.5, delay: 0.35, ease: "easeOut" as const },
            })}
        style={{ transformBox: "fill-box", originX: 0.5, originY: 0.5 }}
      >
        <Star cx={148} cy={58} r={5.5} fill={MINT} />
      </motion.g>
      <motion.g
        {...(reduce
          ? {}
          : {
              animate: { scale: [0.5, 1.1, 1], opacity: [0, 1, 0.9] },
              transition: { duration: 1.3, repeat: Infinity, repeatDelay: 0.5, delay: 0.7, ease: "easeOut" as const },
            })}
        style={{ transformBox: "fill-box", originX: 0.5, originY: 0.5 }}
      >
        <Star cx={112} cy={32} r={5} fill={DEEP} />
      </motion.g>
    </motion.g>
  );
}

/* ---------- Empty — นอนขดหลับหุบ ---------- */
function EmptyPose({ reduce }: PoseProps) {
  return (
    <g>
      <ellipse cx="80" cy="139" rx="44" ry="6.5" fill={DEEP} opacity={0.12} />
      <motion.g
        style={{ transformBox: "fill-box", originX: 0.5, originY: 1 }}
        {...(reduce
          ? {}
          : {
              animate: { scaleY: [1, 1.02, 1] },
              transition: { duration: 3.2, repeat: Infinity, ease: "easeInOut" as const },
            })}
      >
        {/* ตัวขด */}
        <ellipse cx="80" cy="110" rx="46" ry="30" fill={BODY} stroke={OUTLINE} strokeWidth={3.5} />
        <clipPath id="m-empty-body">
          <ellipse cx="80" cy="110" rx="46" ry="30" />
        </clipPath>
        <g clipPath="url(#m-empty-body)">
          <rect x="34" y="118" width="92" height="22" fill={DEEP} opacity={0.28} />
          <path d="M34 118 Q58 112 84 117 T126 116" stroke={OUTLINE} strokeWidth={2.5} fill="none" opacity={0.6} />
        </g>
        {/* ฝาหุบมุมข้าง */}
        <rect x="40" y="86" width="15" height="13" rx="5.5" fill={DEEP} stroke={OUTLINE} strokeWidth={3} transform="rotate(-24 47 92)" />
        {/* ตาปิดสนิท */}
        <path d="M62 102 Q66 106 70 102" stroke={INK} strokeWidth={2.5} fill="none" strokeLinecap="round" />
        <path d="M88 102 Q92 106 96 102" stroke={INK} strokeWidth={2.5} fill="none" strokeLinecap="round" />
        {/* ปากหลับ */}
        <circle cx="79" cy="112" r="1.8" fill={INK} />
        {/* มือกอดท้อง */}
        <rect x="70" y="118" width="18" height="9" rx="4.5" fill={BODY} stroke={OUTLINE} strokeWidth={2.5} />
      </motion.g>
      {/* zzz ลอย */}
      <motion.text
        x={124}
        y={78}
        fontSize={17}
        fontWeight={700}
        fill={BODY}
        stroke={DEEP}
        strokeWidth={1}
        {...(reduce
          ? {}
          : {
              animate: { opacity: [0, 0.9, 0], y: [0, -7] },
              transition: { duration: 2.4, repeat: Infinity, ease: "easeOut" as const, times: [0, 0.4, 1] },
            })}
      >
        z
      </motion.text>
      <motion.text
        x={136}
        y={62}
        fontSize={12}
        fontWeight={700}
        fill={BODY}
        stroke={DEEP}
        strokeWidth={0.8}
        {...(reduce
          ? {}
          : {
              animate: { opacity: [0, 0.9, 0], y: [0, -6] },
              transition: { duration: 2.4, repeat: Infinity, ease: "easeOut" as const, times: [0, 0.4, 1], delay: 1.2 },
            })}
      >
        z
      </motion.text>
    </g>
  );
}

export function BatteryMascot({
  mode,
  reduce = false,
}: {
  mode: MascotMode;
  reduce?: boolean;
}) {
  const pose = reduce && mode === "charging" ? "idle" : mode;
  if (reduce) {
    return (
      <svg viewBox="0 0 160 160" className="h-full w-full" aria-hidden>
        {pose === "charging" ? <ChargingPose reduce /> : pose === "empty" ? <EmptyPose reduce /> : <IdlePose reduce />}
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 160 160" className="h-full w-full" aria-hidden>
      <AnimatePresence mode="wait" initial={false}>
        <motion.g
          key={pose}
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22, ease: "easeOut" }}
          style={{ transformBox: "fill-box", originX: 0.5, originY: 0.5 }}
        >
          {pose === "charging" ? <ChargingPose reduce={false} /> : pose === "empty" ? <EmptyPose reduce={false} /> : <IdlePose reduce={false} />}
        </motion.g>
      </AnimatePresence>
    </svg>
  );
}
