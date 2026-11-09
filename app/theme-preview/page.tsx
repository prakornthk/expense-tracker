import type { Metadata } from "next";
import { ThemePreview } from "@/components/theme-preview";

export const metadata: Metadata = {
  title: "ตัวอย่างสี accent — Expense Tracker",
  description:
    "หน้าตัวอย่าง 3 พาเลตต์สี accent (light/dark) เพื่อการตัดสินใจ — ไม่กระทบข้อมูลจริง",
  robots: { index: false, follow: false },
};

export default function ThemePreviewPage() {
  return <ThemePreview />;
}
