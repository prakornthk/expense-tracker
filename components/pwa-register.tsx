"use client";

import { useEffect } from "react";

/** ลงทะเบียน service worker (offline อ่านอย่างเดียว — ไม่มี background sync) */
export function PwaRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const register = () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // SW ล้มเหลว = ใช้แอปแบบออนไลน์ปกติ ไม่ block การใช้งาน
      });
    };
    if (document.readyState === "complete") {
      register();
    } else {
      window.addEventListener("load", register, { once: true });
      return () => window.removeEventListener("load", register);
    }
  }, []);
  return null;
}
