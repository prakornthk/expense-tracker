# ADR-0001: ยกเลิก v1.2 บน PWA — เปลี่ยนไปทำ native companion app (React Native + Expo)

- สถานะ: **ยอมรับแล้ว** (มติเจ้าของ — grill วันที่ 2026-11-10, ล็อกแล้ว)
- วันที่: 2026-11-10
- ใบงานที่เกี่ยวข้อง: ATLA-615 (ใบแม้ Native v1), ATLA-609/610 (v1.2 บน PWA — ยกเลิก), ATLA-616 (scope/AC), ATLA-617 (implement รอบ 1), ATLA-619 (implement รอบ 2), ATLA-618 (คู่มือ build)

## บริบท

Expense Tracker เป็นเว็บแอป (Next.js + SQLite) deploy บน NiSK ที่ money.quantumatr.com — จดด่วน `60 กาแฟ`, รายรับ-รายจ่าย, วิเคราะห์/audit แบบ personal ผู้ใช้คนเดียว (เจ้าของ) บน iPhone 17 Pro Max

แผนเดิม (v1.2 — ATLA-609/610) คือต่อยอดบน **PWA** เดิม: recurring รายการประจำ, วิธีจ่าย, streak การจด, offline sync และงาน installable/safe-area ฝั่ง PWA

ข้อจำกัดที่ทำให้ PWA เป็นขา: Home Screen widget — ความต้องการหลักของเจ้าของคือ "เห็นยอดวันนี้ + แตะเข้าจดด่วน" ได้จากหน้า Home โดยไม่ต้องเปิดเว็บ — PWA ไม่มีทางทำ Home Screen widget บน iOS ได้ (WidgetKit เป็นสิทธิ์เฉพาะ native app extension) และ web push / ประสบการณ์ offline ของ PWA บน iOS ยังถูกกั้นหลายจุด

## มติ (grill 2026-11-10)

1. **Companion app ไม่ใช่ย้ายบ้านทั้งหลัง** — แอป native ทำ 3 อย่าง: จดด่วน, Home Screen widget, รายการด่วน — เว็บ money.quantumatr.com **อยู่ต่อ** เป็นจอวิเคราะห์/audit หลัก ข้อมูลชุดเดียวกันผ่าน API เดิม
2. **React Native + Expo** — ทีมลึก TypeScript/Next.js ใช้ skill เดิมได้เกือบหมด (port `lib/parser.ts` ได้เกือบตรง ๆ) — widget เป็น Swift extension แยกผ่าน Expo config plugin
3. **Backend ไม่แตะ** — Next.js API + SQLite บน NiSK ยังเป็นแหล่งความจริงเดิม แอปเก็บ cache/queue offline ในเครื่อง ต่อเน็ตค่อย sync ขึ้น (idempotent ผ่าน `client_id`)
4. **การแจกแจงระยะ dev** — sign ด้วย Apple ID ฟรี ติดตั้งเฉพาะเครื่องเจ้าของ แอปหมดอายุ 7 วัน ต่ออายุด้วย AltStore/SideStore — เจ้าของมี MacBook Pro M5 build เอง อัปเกรด Apple Developer ($99/ปี) + TestFlight เมื่อเริ่มใช้จริง (แยกตัดสินใจภายหลัง)
5. **Build/sign เกิดบน Mac ของเจ้าของ** — ทีมส่งมอบ repo + คู่มือ build (`docs/native-build-guide.md`) ที่เจ้าของรันเองได้ ไม่มี deploy pipeline ใหม่ (backend ไม่แตะ)
6. **v1.2 บน PWA ยกเลิก** (ATLA-609/610) — หัวข้อที่ยังใช้ได้ (recurring, วิธีจ่าย, streak, offline sync) ย้ายเข้า backlog ระยะหลังของแอป native การออกแบบ offline sync จาก v1.2 ใช้ต่อได้

## ทางเลือกที่พิจารณา

| ทางเลือก | ข้อดี | ข้อเสีย | ผล |
|---|---|---|---|
| **ต่อบน PWA เดิม (v1.2)** | โค้ดชุดเดียว deploy ง่าย ไม่มี Xcode/Mac ในวง | **ทำ Home Screen widget บน iOS ไม่ได้**, offline ถูก iOS กั้น, push ใช้ไม่ได้ — โจทย์หลักของเจ้าของไม่สำเร็จ | ยกเลิก |
| **Native ล้วน (Swift/SwiftUI)** | ประสบการณ์ iOS เต็มที่สุด | ทีมไม่มี skill Swift — ทุก feature ต้องเขียนใหม่หมด จดด่วน/parser เขียนซ้ำ 2 ชุดภาษา | ปฏิเสธ |
| **React Native + Expo (bare workflow)** | TS ทักษะเดิมใช้ได้, widget ทำได้ผ่าน Swift extension, prebuild สร้างโครง iOS จาก config ใน repo — ไม่ต้อง commit `ios/` | ต้องมี Mac สำหรับ build, การแจกแจง dev ผ่าน Apple ID ฟรีหมดอายุ 7 วัน | **เลือก** |
| **Flutter** | cross-platform ดี | ทีมไม่มี skill Dart — ห่างจาก TS/Next.js ที่สุด | ปฏิเสธ |

## ผลกระทบ

**ทำ:**
- โครง `mobile/` ใน repo เดียวกัน (monorepo) — Expo SDK 58 + expo-router + TypeScript, CNG (ไม่ commit `ios/` — `npx expo prebuild` สร้างจาก `app.json` + `mobile/plugins/with-widget-extension` เสมอ)
- Widget เป็น WidgetKit extension: ยอดวันนี้ส่งจากแอปผ่าน App Group (`group.com.quantumatr.expensetracker`) + `WidgetCenter.reloadAllTimelines()` แตะเปิดแอปที่จอจดด่วน รายละเอียดกลไก timeline ใน `mobile/plugins/expense-widget/ExpenseWidget.swift`
- Offline queue ใช้โครง `QueuedQuickEntry` เดียวกับเว็บ (client_id UUID, date Asia/Bangkok, created_at ISO) — sync ขึ้น API เดิมแบบ idempotent ไม่มีรายการซ้ำ
- Entitlements จำกัดเฉพาะ App Groups (Apple ID ฟรี ใช้ได้) — ห้าม Push/iCloud/Associated Domains คู่มือ build เจ้าของ: `docs/native-build-guide.md`

**ไม่ทำ / เปลี่ยน:**
- เว็บ + backend NiSK ไม่แตะทุก PR — จดด่วนบนเว็บ, keyword learning, PWA installable, deploy Docker คงพฤติกรรมเดิม
- v1.2 บน PWA ถูกแทนที่ — recurring/วิธีจ่าย/streak ย้ายไป backlog ระยะหลังของแอป native
- ไม่ขึ้น App Store ใน v1 — ติดตั้งเฉพาะเครื่องเจ้าของ

**ความเสี่ยงที่ยอมรับ:**
- Apple ID ฟรี: แอปหมดอายุ 7 วัน (AltStore refresh อัตโนมัติเมื่อ Mac เปิดค้าง + Wi-Fi เดียวกัน), เพดาน 10 App ID/7 วัน, ติดตั้ง ≤ 3 เครื่อง — ระยะ dev ยอมรับ ถ้าใช้จริงจังค่อยอัปเกรด $99/ปี
- Build ขึ้นกับเครื่อง Mac ของเจ้าของ — ทีมตรวจ Swift/widget ได้เชิงโครงสร้างเท่านั้น (build จริงครั้งแรกเกิดบน Mac ของเจ้าของ)
