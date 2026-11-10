"use client";

import { useCallback, useEffect, useState } from "react";
import {
  QUEUE_CHANGED_EVENT,
  listQueue,
  syncQueue,
  type QueuedEntry,
} from "@/lib/offline-queue";

/**
 * สถานะคิวจด offline + ตัวกระตุ้น sync ทุกหน้า (hook นี้ใช้ได้หลายจุด —
 * POST ถูก dedupe ด้วย in-flight guard ใน syncQueue, toast/refresh ครั้งเดียว
 * ผ่าน QUEUE_SYNCED_EVENT ที่ SyncWatcher ฟังจุดเดียว)
 * sync เองเมื่อ (1) เปิดแอป (2) กลับออนไลน์ (3) กลับมาดูแอป — ไม่ต้องกดปุ่ม
 */
export function useSyncQueue() {
  const [pending, setPending] = useState<QueuedEntry[]>([]);
  const [syncing, setSyncing] = useState(false);

  const runSync = useCallback(async () => {
    setSyncing(true);
    try {
      await syncQueue();
    } finally {
      setPending(listQueue());
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPending(listQueue());
    const onOnline = () => {
      void runSync();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") void runSync();
    };
    const onChanged = () => setPending(listQueue());
    window.addEventListener("online", onOnline);
    window.addEventListener(QUEUE_CHANGED_EVENT, onChanged);
    document.addEventListener("visibilitychange", onVisible);
    // เปิดแอปมาทั้งที่คิวค้างจากรอบก่อน → ลอง sync ทันที
    void runSync();
    // คิวยังค้าง = ยังไม่อัปขึ้น → ลองซ้ำทุก 3 วินาทีจนกว่าจะสำเร็จ
    // (event online บางครั้งยิงก่อนเน็ตใช้ได้จริง — ครั้งเดียวอาจตก)
    const retryTimer = setInterval(() => {
      if (listQueue().length > 0) void runSync();
    }, 3000);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener(QUEUE_CHANGED_EVENT, onChanged);
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(retryTimer);
    };
  }, [runSync]);

  return {
    pending,
    pendingCount: pending.length,
    syncing,
    runSync,
  };
}
