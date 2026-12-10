"use client";

/**
 * มาสคอตแบตเตอรี่ 3 สต็อต ประจำจอ EV (ATLA-951 ส่วน A) — Concept B ชีต flat-vector รอบ 2
 * (มติเจ้าของ 2026-12-10 21:58 แทนมติรอบแรก): แบตทรงตั้ง ขั้วบน ตาหลับยิ้ม (^^) มีแก้ม
 * - Idle — ยืนตรง แกว่งนุ่ม ๆ วนตลอด
 * - Charging — สายไฟเสียบซ้าย + ฟ้าผ่า + ประกาย ~1.5 วิ หลังบันทึก (parent จับเวลา) แล้วกลับ idle
 * - Empty — นอนตะแคง ตาปิดหลับ zzz (แทน empty state ประวัติ EV เดิม)
 * วาดตามชีตรอบ 2 ชิ้นต่อชิ้น (body/terminal/eyes/mouth/arms/feet/cable/bolt/sparkle/zzz) —
 * ขยับด้วย transform/scale/rotate/opacity ล้วน ไม่มี gradient/เงา/path-morph
 * palette ชีต: #047857 / #34d399 / #064e3b / #ecfdf5 / #ffffff / #111827 — เดิมทั้ง light/dark
 * prefers-reduced-motion: ทุกสต็อตหยุดนิ่งเป็น pose — charging ไม่เล่น (parent ส่ง idle แทน)
 */
import { AnimatePresence, motion } from "framer-motion";

export type MascotMode = "idle" | "charging" | "empty";

const OUTLINE = "#064e3b";
const BODY = "#34d399";
const DEEP = "#047857";
const MINT = "#ecfdf5";
const INK = "#111827";

type PoseProps = { reduce: boolean };

/* ---------- Idle — ทรงตั้ง ตาหลับยิ้ม (^^) มีแก้ม ---------- */
function IdlePose({ reduce }: PoseProps) {
  return (
    <motion.g
      style={{ transformBox: "fill-box", originX: 0.5, originY: 1 }}
      {...(reduce
        ? {}
        : {
            animate: { rotate: [-2.5, 2.5, -2.5] },
            transition: { duration: 3.2, repeat: Infinity, ease: "easeInOut" as const },
          })}
    >
      {/* ขั้วบน */}
      <rect x="69" y="14" width="22" height="12" rx="5" fill="#ffffff" stroke={OUTLINE} strokeWidth={3} />
      {/* ตัว */}
      <rect x="47" y="26" width="66" height="104" rx="22" fill="#ffffff" stroke={OUTLINE} strokeWidth={3.5} />
      <clipPath id="mb-idle-body">
        <rect x="47" y="26" width="66" height="104" rx="22" />
      </clipPath>
      {/* ระดับชาร์จ — ครึ่งล่างเขียนขอบคลื่น */}
      <g clipPath="url(#mb-idle-body)">
        <path d="M47 70 Q61 62 76 69 Q91 76 113 66 L113 130 L47 130 Z" fill={BODY} />
      </g>
      {/* ตาหลับยิ้ม (^^) */}
      <path d="M63 49 Q67.5 43.5 72 49" stroke={INK} strokeWidth={2.6} fill="none" strokeLinecap="round" />
      <path d="M88 49 Q92.5 43.5 97 49" stroke={INK} strokeWidth={2.6} fill="none" strokeLinecap="round" />
      {/* แก้ม */}
      <circle cx="59" cy="55" r="4" fill={BODY} opacity={0.55} />
      <circle cx="101" cy="55" r="4" fill={BODY} opacity={0.55} />
      {/* ปากยิ้ม */}
      <path d="M77 54 Q80 57.5 83 54" stroke={INK} strokeWidth={2.2} fill="none" strokeLinecap="round" />
      {/* แขน */}
      <path d="M47 78 Q41 84 42 92" stroke={OUTLINE} strokeWidth={3} fill="none" strokeLinecap="round" />
      <path d="M113 78 Q119 84 118 92" stroke={OUTLINE} strokeWidth={3} fill="none" strokeLinecap="round" />
      {/* ขา */}
      <rect x="61" y="129" width="13" height="11" rx="5" fill="#ffffff" stroke={OUTLINE} strokeWidth={3} />
      <rect x="86" y="129" width="13" height="11" rx="5" fill="#ffffff" stroke={OUTLINE} strokeWidth={3} />
    </motion.g>
  );
}

/* ---------- ดาว 4 แฉกแบน (sparkle) ---------- */
function Star({ cx, cy, r, fill, stroke }: { cx: number; cy: number; r: number; fill: string; stroke?: string }) {
  return (
    <path
      d={`M${cx} ${cy - r} L${cx + r * 0.28} ${cy - r * 0.28} L${cx + r} ${cy} L${cx + r * 0.28} ${cy + r * 0.28} L${cx} ${cy + r} L${cx - r * 0.28} ${cy + r * 0.28} L${cx - r} ${cy} L${cx - r * 0.28} ${cy - r * 0.28} Z`}
      fill={fill}
      stroke={stroke}
      strokeWidth={stroke ? 1.5 : 0}
      strokeLinejoin="round"
    />
  );
}

/* ---------- Charging — สายเสียบซ้าย + ฟ้าผ่า + ประกาย ---------- */
function ChargingPose({ reduce }: PoseProps) {
  return (
    <motion.g
      {...(reduce
        ? {}
        : {
            animate: { y: [0, -2, 0] },
            transition: { duration: 0.9, repeat: Infinity, ease: "easeInOut" as const },
          })}
    >
      {/* สายไฟ + ปลั๊ก — เลื่อนเข้าจากซ้ายตอนเข้าสต็อต */}
      <motion.g
        initial={reduce ? false : { opacity: 0, x: -8 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.25, ease: "easeOut" }}
      >
        <path d="M0 124 Q16 124 26 114 Q32 108 34 102" stroke={OUTLINE} strokeWidth={3.5} fill="none" strokeLinecap="round" />
        <rect x="34" y="92" width="13" height="12" rx="3" fill={DEEP} stroke={OUTLINE} strokeWidth={3} />
      </motion.g>
      {/* ขั้วบน */}
      <rect x="69" y="14" width="22" height="12" rx="5" fill="#ffffff" stroke={OUTLINE} strokeWidth={3} />
      {/* ตัว */}
      <rect x="47" y="26" width="66" height="104" rx="22" fill="#ffffff" stroke={OUTLINE} strokeWidth={3.5} />
      <clipPath id="mb-charge-body">
        <rect x="47" y="26" width="66" height="104" rx="22" />
      </clipPath>
      <g clipPath="url(#mb-charge-body)">
        <path d="M47 70 Q61 62 76 69 Q91 76 113 66 L113 130 L47 130 Z" fill={BODY} />
      </g>
      {/* ฟ้าผ่า */}
      <path
        d="M80 52 L67 74 L75 74 L71 90 L88 70 L80 70 L86 52 Z"
        fill={OUTLINE}
        strokeLinejoin="round"
      />
      {/* ตาหลับยิ้ม (^^) */}
      <path d="M63 49 Q67.5 43.5 72 49" stroke={INK} strokeWidth={2.6} fill="none" strokeLinecap="round" />
      <path d="M88 49 Q92.5 43.5 97 49" stroke={INK} strokeWidth={2.6} fill="none" strokeLinecap="round" />
      {/* แก้ม */}
      <circle cx="59" cy="55" r="4" fill={BODY} opacity={0.55} />
      <circle cx="101" cy="55" r="4" fill={BODY} opacity={0.55} />
      {/* ปากยิ้ม */}
      <path d="M77 54 Q80 57.5 83 54" stroke={INK} strokeWidth={2.2} fill="none" strokeLinecap="round" />
      {/* แขน */}
      <path d="M47 78 Q41 84 42 92" stroke={OUTLINE} strokeWidth={3} fill="none" strokeLinecap="round" />
      <path d="M113 78 Q119 84 118 92" stroke={OUTLINE} strokeWidth={3} fill="none" strokeLinecap="round" />
      {/* ขา */}
      <rect x="61" y="129" width="13" height="11" rx="5" fill="#ffffff" stroke={OUTLINE} strokeWidth={3} />
      <rect x="86" y="129" width="13" height="11" rx="5" fill="#ffffff" stroke={OUTLINE} strokeWidth={3} />
      {/* ประกาย 3 จุดรอบขั้ว — pop วน */}
      <motion.g
        {...(reduce
          ? {}
          : {
              animate: { scale: [0.5, 1.15, 1], opacity: [0, 1, 0.9] },
              transition: { duration: 1.2, repeat: Infinity, repeatDelay: 0.4, ease: "easeOut" as const },
            })}
        style={{ transformBox: "fill-box", originX: 0.5, originY: 0.5 }}
      >
        <Star cx={54} cy={28} r={5} fill={BODY} />
      </motion.g>
      <motion.g
        {...(reduce
          ? {}
          : {
              animate: { scale: [0.5, 1.15, 1], opacity: [0, 1, 0.9] },
              transition: { duration: 1.2, repeat: Infinity, repeatDelay: 0.4, delay: 0.3, ease: "easeOut" as const },
            })}
        style={{ transformBox: "fill-box", originX: 0.5, originY: 0.5 }}
      >
        <Star cx={110} cy={20} r={7} fill={MINT} stroke={OUTLINE} />
      </motion.g>
      <motion.g
        {...(reduce
          ? {}
          : {
              animate: { scale: [0.5, 1.1, 1], opacity: [0, 1, 0.9] },
              transition: { duration: 1.2, repeat: Infinity, repeatDelay: 0.4, delay: 0.6, ease: "easeOut" as const },
            })}
        style={{ transformBox: "fill-box", originX: 0.5, originY: 0.5 }}
      >
        <Star cx={122} cy={36} r={4.5} fill={BODY} />
      </motion.g>
    </motion.g>
  );
}

/* ---------- Empty — นอนตะแคง ตาปิด zzz ---------- */
function EmptyPose({ reduce }: PoseProps) {
  return (
    <g>
      <motion.g
        style={{ transformBox: "fill-box", originX: 0.5, originY: 1 }}
        {...(reduce
          ? {}
          : {
              animate: { scaleY: [1, 1.02, 1] },
              transition: { duration: 3.4, repeat: Infinity, ease: "easeInOut" as const },
            })}
      >
        {/* ขั้วมุมบนซ้ายของตัวที่นอนแล้ว */}
        <rect x="18" y="68" width="15" height="11" rx="4.5" fill="#ffffff" stroke={OUTLINE} strokeWidth={3} />
        {/* ตัวนอนตะแคง */}
        <rect x="24" y="78" width="112" height="54" rx="22" fill="#ffffff" stroke={OUTLINE} strokeWidth={3.5} />
        <clipPath id="mb-empty-body">
          <rect x="24" y="78" width="112" height="54" rx="22" />
        </clipPath>
        <g clipPath="url(#mb-empty-body)">
          <path d="M24 106 Q40 100 56 105 Q72 110 88 105 Q104 100 136 106 L136 132 L24 132 Z" fill={BODY} />
        </g>
        {/* ตาปิดหลับ */}
        <path d="M50 95 Q54 99 58 95" stroke={INK} strokeWidth={2.6} fill="none" strokeLinecap="round" />
        <path d="M66 95 Q70 99 74 95" stroke={INK} strokeWidth={2.6} fill="none" strokeLinecap="round" />
        {/* แก้ม */}
        <circle cx="47" cy="100" r="3.5" fill={BODY} opacity={0.55} />
        <circle cx="77" cy="100" r="3.5" fill={BODY} opacity={0.55} />
        {/* ปากหลับ */}
        <path d="M60 102 Q63 104.5 66 102" stroke={INK} strokeWidth={2} fill="none" strokeLinecap="round" />
        {/* แขนกอดท้อง */}
        <path d="M84 122 Q92 126 100 122" stroke={OUTLINE} strokeWidth={3} fill="none" strokeLinecap="round" />
        {/* ขาปลายขวา */}
        <rect x="112" y="129" width="11" height="9" rx="4" fill="#ffffff" stroke={OUTLINE} strokeWidth={3} />
        <rect x="125" y="129" width="11" height="9" rx="4" fill="#ffffff" stroke={OUTLINE} strokeWidth={3} />
      </motion.g>
      {/* zzz ลอย */}
      <motion.text
        x={118}
        y={64}
        fontSize={14}
        fontWeight={700}
        fill={BODY}
        stroke={DEEP}
        strokeWidth={0.8}
        {...(reduce
          ? {}
          : {
              animate: { opacity: [0, 0.95, 0], y: [0, -6] },
              transition: { duration: 2.4, repeat: Infinity, ease: "easeOut" as const, times: [0, 0.4, 1] },
            })}
      >
        z
      </motion.text>
      <motion.text
        x={130}
        y={48}
        fontSize={19}
        fontWeight={700}
        fill={BODY}
        stroke={DEEP}
        strokeWidth={0.9}
        {...(reduce
          ? {}
          : {
              animate: { opacity: [0, 0.95, 0], y: [0, -7] },
              transition: { duration: 2.4, repeat: Infinity, ease: "easeOut" as const, times: [0, 0.4, 1], delay: 1.2 },
            })}
      >
        Z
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
          initial={{ opacity: 0, scale: 0.95 }}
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
