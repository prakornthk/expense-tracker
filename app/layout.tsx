import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Toaster } from "@/components/ui/sonner";
import { ThemeProvider } from "@/components/theme-provider";
import { PwaRegister } from "@/components/pwa-register";
import "./globals.css";

/**
 * IBM Plex Sans Thai — bundled เป็น asset ใน repo (มติ 5 / AC4)
 * ห้ามโหลดจาก CDN ตอนรัน
 */
const plexSansThai = localFont({
  variable: "--font-sans",
  display: "swap",
  src: [
    { path: "./fonts/IBMPlexSansThai-Regular.woff2", weight: "400", style: "normal" },
    { path: "./fonts/IBMPlexSansThai-Medium.woff2", weight: "500", style: "normal" },
    { path: "./fonts/IBMPlexSansThai-SemiBold.woff2", weight: "600", style: "normal" },
    { path: "./fonts/IBMPlexSansThai-Bold.woff2", weight: "700", style: "normal" },
  ],
});

export const metadata: Metadata = {
  title: "Expense Tracker",
  description: "จดรายรับ-รายจ่ายส่วนตัว — local-first บนเครื่อง",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Expense",
  },
  icons: {
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f6f5" },
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="th"
      suppressHydrationWarning
      className={`${plexSansThai.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans">
        <ThemeProvider>{children}</ThemeProvider>
        <PwaRegister />
        <Toaster position="top-center" richColors />
      </body>
    </html>
  );
}
