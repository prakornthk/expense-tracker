/**
 * หน้ามาสคอตเล็ก 2 อารมณ์ (ATLA-998) — ภาษาเส้นเดียวกับ battery-mascot (stroke โค้ง แก้มจุดกลม)
 * ยิ้มดีใจ — overlay บันทึกสำเร็จ (จุดที่ 1) · เศร้า — undo bar ตอนลบ (จุดที่ 2)
 * สีตาม currentColor ธีม light/dark ถูกทั้งคู่ · ไม่มี emoji (R14)
 */
export function MascotHappyFace({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="none">
      <path d="M7 10 Q9 7.4 11 10" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
      <path d="M13 10 Q15 7.4 17 10" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
      <path d="M8 14 Q12 17.6 16 14" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
      <circle cx="6" cy="13" r="1.7" fill="currentColor" opacity={0.45} />
      <circle cx="18" cy="13" r="1.7" fill="currentColor" opacity={0.45} />
    </svg>
  );
}

export function MascotSadFace({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="none">
      <path d="M7 11 Q9 13.6 11 11" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
      <path d="M13 11 Q15 13.6 17 11" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
      <path d="M8 17 Q12 13.4 16 17" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
    </svg>
  );
}
