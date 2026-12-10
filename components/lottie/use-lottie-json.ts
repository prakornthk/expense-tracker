"use client";

/**
 * Lazy-load hook กลางของไฟล์ Lottie JSON (ATLA-948 รอบ 2 — โน้ต Ash รอบ 1 ข้อ 5)
 * dynamic import แยก chunk — ไม่พอง main bundle; ready=false ให้รอก่อนโหลด
 * (เช่น รอ resolvedTheme ของ next-themes ยืนก่อน กัน dark ไป fetch chunk light ฟรี ๆ ตอนต้น)
 */
import { useEffect, useState } from "react";

export function useLottieJson(
  loader: () => Promise<{ default: object }>,
  ready = true,
): object | null {
  const [data, setData] = useState<object | null>(null);
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    void loader().then((m) => {
      if (!cancelled) setData(m.default);
    });
    return () => {
      cancelled = true;
    };
  }, [loader, ready]);
  return data;
}
