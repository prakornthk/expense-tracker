import type { MetadataRoute } from "next";

/** PWA manifest — installable: name/icons(รวม maskable)/display/start_url ครบ (AC 1) */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Expense Tracker",
    short_name: "Expense",
    description: "จดและวิเคราะห์/audit รายรับ-รายจ่ายส่วนตัว",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#14121f",
    theme_color: "#14121f",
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
