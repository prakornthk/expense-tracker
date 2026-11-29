import type { MetadataRoute } from "next";

export const dynamic = "force-static";

/** PWA manifest — installable: Add to Home Screen บน iOS Safari ได้ (มติ 9 / AC8) */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Expense Tracker",
    short_name: "Expense",
    description: "จดรายรับ-รายจ่ายส่วนตัว — local-first บนเครื่อง ไม่มี server",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f5f6f5",
    theme_color: "#059669",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
