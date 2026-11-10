"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { QUEUE_SYNCED_EVENT } from "@/lib/offline-queue";
import { useSyncQueue } from "@/lib/use-sync-queue";

/**
 * ติดตั้งครั้งเดียวที่ layout — ครอบทุกหน้า: จด offline จากหน้าไหนก็ได้
 * sync ขึ้นเองเมื่อกลับออนไลน์ (ไม่ต้องเข้า /transactions ก่อน)
 * toast + refresh หลัง sync สำเร็จทำที่จุดเดียวนี้ ไม่ดังซ้ำแม้ hook ถูกใช้หลายที่
 */
export function SyncWatcher() {
  const router = useRouter();
  useSyncQueue();

  useEffect(() => {
    const onSynced = (event: Event) => {
      const synced = (event as CustomEvent<{ synced: number }>).detail?.synced ?? 0;
      if (synced > 0) {
        toast.success(`sync ขึ้น server แล้ว ${synced} รายการ`);
        router.refresh();
      }
    };
    window.addEventListener(QUEUE_SYNCED_EVENT, onSynced);
    return () => window.removeEventListener(QUEUE_SYNCED_EVENT, onSynced);
  }, [router]);

  return null;
}
