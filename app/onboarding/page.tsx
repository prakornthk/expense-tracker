"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Zap, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ONBOARDING_SEEN_KEY } from "@/lib/flags";

// สเปกล็อก ATLA-811: onboarding ×2 (รวมจอทั้งหมด 5 จอพอดี) — W2 ref เดิมมี 3 dots
// แต่จำนวนจอถูกล็อกไว้ 2 จอ จึงรวมเนื้อหา "รายการ/ยอดวันนี้" เข้าจอแรก
const SLIDES = [
  {
    icon: Zap,
    title: "จดรายรับรายจ่าย จบบรรทัดเดียว",
    body: "พิมพ์ “60 กาแฟ” แล้วกด Enter — แอปแยกจำนวนกับหมวดให้เอง เรียนรู้คำที่คุณใช้ประจำ และเห็นยอดรายรับ-รายจ่าย-คงเหลือของวันในจอเดียว",
  },
  {
    icon: ShieldCheck,
    title: "ข้อมูลอยู่บนเครื่องคุณเท่านั้น",
    body: "ไม่มี server ไม่มีบัญชี — ใช้ได้แม้ออฟไลน์ และสำรอง/ย้ายเครื่องด้วยไฟล์เดียว",
  },
] as const;

export default function OnboardingPage() {
  const router = useRouter();
  const reduce = useReducedMotion();
  const [step, setStep] = useState(0);
  const slide = SLIDES[step];
  const Icon = slide.icon;
  const isLast = step === SLIDES.length - 1;

  function finish() {
    localStorage.setItem(ONBOARDING_SEEN_KEY, "1");
    router.replace("/");
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 pb-10 pt-6">
      <header className="flex justify-end">
        <button
          type="button"
          onClick={finish}
          className="-m-2 p-3 text-base text-muted-foreground transition-transform active:scale-95"
        >
          ข้าม
        </button>
      </header>

      <div className="flex flex-1 flex-col items-center justify-center gap-6 px-2 text-center">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={step}
            initial={reduce ? false : { opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduce ? undefined : { opacity: 0, x: -24 }}
            transition={{ duration: 0.25 }}
            className="flex flex-col items-center gap-6"
          >
            <span className="flex size-40 items-center justify-center rounded-full bg-accent-soft">
              <Icon className="size-16 text-accent" strokeWidth={1.75} />
            </span>
            <h1 className="text-2xl font-bold leading-snug">{slide.title}</h1>
            <p className="max-w-xs text-base leading-relaxed text-muted-foreground">
              {slide.body}
            </p>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="mt-10 flex flex-col items-center gap-6">
        <div className="flex gap-2" aria-hidden>
          {SLIDES.map((_, i) => (
            <span
              key={i}
              className={`size-2 rounded-full transition-colors ${
                i === step ? "bg-accent" : "bg-border"
              }`}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={() => (isLast ? finish() : setStep(step + 1))}
          className="w-full rounded-full bg-primary py-4 text-center text-lg font-bold text-primary-foreground shadow-sm transition-transform active:scale-[0.98]"
        >
          {isLast ? "เริ่มใช้งาน" : "ถัดไป"}
        </button>
      </div>
    </main>
  );
}
