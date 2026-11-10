"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  QUEUE_CHANGED_EVENT,
  listQueue,
  syncQueue,
  type QueuedEntry,
} from "@/lib/offline-queue";

/**
 * สถานะคิวจด offline — sync เองเมื่อ (1) เปิดแอป (2) กลับออนไลน์ (3) กลับมาดูแอป
 * ไม่ต้องกดปุ่ม — sync สำเร็จเมื่อไรรายการหายจากคิวและ refresh ข้อมูล server ให้เอง
 */
export function useSyncQueue() {
  const router = useRouter();
  const [pending, setPending] = useState<QueuedEntry[]>([]);
  const [syncing, setSyncing] = useState(false);

  const runSync = useCallback(async () => {
    setSyncing(true);
    try {
      const synced = await syncQueue();
      if (synced > 0) {
        toast.success(`sync ขึ้น server แล้ว ${synced} รายการ`);
        router.refresh();
      }
    } finally {
      setPending(listQueue());
      setSyncing(false);
    }
  }, [router]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPending(listQueue());
    const onOnline = () => void runSync();
    const onVisible = () => {
      if (document.visibilityState === "visible") void runSync();
    };
    const onChanged = () => setPending(listQueue());
    window.addEventListener("online", onOnline);
    window.addEventListener(QUEUE_CHANGED_EVENT, onChanged);
    document.addEventListener("visibilitychange", onVisible);
    // เปิดแอปมาทั้งที่คิวค้างจากรอบก่อน → ลอง sync ทันที
    void runSync();
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener(QUEUE_CHANGED_EVENT, onChanged);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [runSync]);

  return {
    pending,
    pendingCount: pending.length,
    syncing,
    runSync,
  };
}
