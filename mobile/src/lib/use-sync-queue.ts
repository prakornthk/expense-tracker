import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, type AppStateStatus } from "react-native";
import NetInfo from "@react-native-community/netinfo";

import { listQueue, syncQueue, type QueuedQuickEntry } from "@/lib/offline-queue";

/**
 * สถานะคิวจด offline + ตัวกระตุ้น sync อัตโนมัติ (โครงเดียวกับ lib/use-sync-queue.ts ของเว็บ)
 * sync เองเมื่อ (1) เปิดแอป (2) กลับออนไลน์ (NetInfo) (3) กลับมาดูแอป (AppState)
 * (4) คิวยังค้าง → ลองซ้ำทุก 15 วินาที — event ออนไลน์บางทียิงก่อนเน็ตใช้ได้จริง
 * POST ถูก dedupe ด้วย in-flight guard ใน syncQueue เอง
 */
export function useSyncQueue(onSynced?: (synced: number) => void) {
  const [pending, setPending] = useState<QueuedQuickEntry[]>([]);
  const [syncing, setSyncing] = useState(false);
  const onSyncedRef = useRef(onSynced);
  useEffect(() => {
    onSyncedRef.current = onSynced;
  }, [onSynced]);

  const refreshPending = useCallback(async () => {
    setPending(await listQueue());
  }, []);

  const runSync = useCallback(async () => {
    setSyncing(true);
    try {
      const synced = await syncQueue();
      setPending(await listQueue());
      if (synced > 0) onSyncedRef.current?.(synced);
    } finally {
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    // โหลดคิวค้างจาก AsyncStorage ตอน mount — setState เกิดหลัง await (async load
    // จาก external system ไม่ใช่ cascading render)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refreshPending();
    // เปิดแอปมาทั้งที่คิวค้างจากรอบก่อน → ลอง sync ทันที
    void runSync();
    const unsubscribeNet = NetInfo.addEventListener((state) => {
      if (state.isConnected) void runSync();
    });
    const onAppState = (status: AppStateStatus) => {
      if (status === "active") void runSync();
    };
    const appStateSub = AppState.addEventListener("change", onAppState);
    const retryTimer = setInterval(() => {
      void (async () => {
        if ((await listQueue()).length > 0) await runSync();
      })();
    }, 15_000);
    return () => {
      unsubscribeNet();
      appStateSub.remove();
      clearInterval(retryTimer);
    };
  }, [refreshPending, runSync]);

  return {
    pending,
    pendingCount: pending.length,
    syncing,
    runSync,
    refreshPending,
  };
}
