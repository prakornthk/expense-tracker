"use client";

import { motion } from "framer-motion";

/** page transition (motion กลุ่ม ค) — template remount ทุกครั้งที่เปลี่ยนหน้า */
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}
