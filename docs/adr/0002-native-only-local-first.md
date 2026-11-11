# ADR-0002: แอป native ล้วน local-first — ตัด server ออกทั้งหมด, SQLite บนเครื่องเป็น store หลัก

- สถานะ: **ยอมรับแล้ว** (มติเจ้าของ — grill วันที่ 2026-11-11, ล็อกแล้ว ห้ามเปลี่ยนไม่ถาม)
- วันที่: 2026-11-11
- ใบงานที่เกี่ยวข้อง: ATLA-637 (มติ grill), ATLA-638 (W1 — Local-first core), ATLA-636 (สำรวจ/backup DB บน NiSK)
- ปรับปรุง: ADR-0001 บางส่วน (โครง native + widget คงเดิม แต่ **โมเดล companion/sync ยกเลิก** — ดู "ผลกระทบ")

## บริบท

ADR-0001 วางโครง native companion app ที่ยังผูกกับ server เดิม: แอป sync ขึ้น API บน NiSK (money.quantumatr.com) ผ่าน offline queue + `client_id`, เว็บเป็นจอวิเคราะห์หลัก, backend เป็นแหล่งความจริงเดียว

ประสบการณ์ใช้จริงช่วง ATLA-636 (สำรวจ production) ทำให้เจ้าของเปลี่ยนมติ (grill 2026-11-11): ผู้ใช้คนเดียว จดบนมือถือล้วน ไม่ต้องมีเว็บ ไม่ต้องมี server — การต้องรัน Docker + Next.js + SQLite บน NiSK เพื่อ "จด 60 กาแฟ" เป็นภาระเกินจำเป็น และ offline queue/sync เพิ่มความผิดพลาดที่ไม่จำเป็น (แอปค้า queue, login หมดอายุ) ของที่ใช้ได้แค่บนเครื่องเดียว

ฐานข้อมูล production บน NiSK มีข้อมูลน้อย (รายงาน ATLA-636: transactions 10, categories 8, keyword_categories 65 — backup เก็บไว้ที่ server แล้ว SHA256 ตรง) — ย้ายได้ในไฟล์เดียว

## มติ (grill 2026-11-11)

1. **ตัด server ออกทั้งหมด** — แอปไม่มี login, ไม่มี API call, ไม่มี offline queue — จดด่วนใช้ได้ตั้งแต่ launch แรกโดยไม่มีบัญชี (AC1) — `grep "quantumatr|EXPO_PUBLIC_API|apiFetch|fetch("` ใน `mobile/src` ต้องไม่เจอ server call (App Group id `group.com.quantumatr.expensetracker` เป็นชื่อ identifier ไม่ใช่ server call — คงเดิม)
2. **SQLite บนเครื่อง (expo-sqlite) เป็น store หลัก** — โครงตารางตาม `db/migrations/` เดิม (categories/transactions/keyword_categories + `client_id`) วาง index รองรับ analytics เฟสถัดไป แต่ **ไม่ implement กราฟ** (มติ 9 — ยังไม่ทำ)
3. **keyword learning ย้ายมาบนเครื่อง** — parser logic (`lib/parser.ts`) คงเดิมทุกกฎ (recency/longest-match) fixtures เดิมผ่านโดยไม่แก้ test เรียนคำจากการแก้หมวดในจอแก้รายการ เหมือน flow PATCH เดิมฝั่ง server เพิ่มพฤติกรรมเดียว: บันทึกโน้ตทั้งประโยคเป็นคำใหม่เมื่อผู้ใช้เลือกหมวด (อุปกรณ์ใหม่ไม่มีตารางคำ production ให้เริ่ม — ต้องเรียนเองจากการใช้, AC3.2)
4. **สำรอง/ย้ายเครื่องด้วยไฟล์ JSON แทน sync** (AC4) — export ไฟล์เดียวครบทุกตารางผ่าน share sheet, import dedupe ด้วย `client_id` แล้ว fallback natural key `(amount, type, date, note, created_at)` — import ซ้ำสองรอบไม่เกิดรายการซ้ำ (AC4.3) หมวด merge ตามชื่อ
5. **นำเข้าประวัติจาก NiSK ครั้งเดียว** (AC5) — เลือกไฟล์ `.db` backup ในแอป → converter ตรวจ schema → คัดลอกตรงค่า (amount เป็นสตางค์อยู่แล้วทั้งสองฝั่ง **ไม่มีการ /100**) — เกณฑ์ตรวจ: จำนวนแถวต้องตรงรายงาน ATLA-636 (10/8/65) และเนื้อหาแถวตรงต้นทาง (AC5.3)
6. **widget ยังเลี้ยงด้วย App Group + WidgetCenter กลไกเดิม** (AC6.2) แต่แหล่งข้อมูลเปลี่ยนจาก API → อ่านจาก SQLite บนเครื่อง — โครง Swift extension ไม่แตะ
7. **release build ไม่ต้องพึ่ง Metro** — JS bundle ฝังในแอป (`expo run:ios --configuration Release` หรือ archive) — คู่มือ build เจ้าของอัปเดตใน PR เดียวกัน
8. **onboarding seen-state คงเดิม** — Keychain `onboarding.seen.v1` ผ่าน expo-secure-store ไม่แตะ (จอ login ถูกลบแต่กลไก seen-state ไม่ใช่ส่วนของ server)
9. **ขอบเขตที่ยังไม่ทำใน W1** — กราฟ/analytics, OCR ใบเสร็จ, recurring, วิธีจ่าย, streak — อยู่ backlog เฟสหลัง (มติ 9)

## ทางเลือกที่พิจารณา

| ทางเลือก | ข้อดี | ข้อเสีย | ผล |
|---|---|---|---|
| **คงโมเดล companion + sync (ADR-0001 เดิม)** | เว็บวิเคราะห์ใช้ต่อได้ ข้อมูลกลางชุดเดียว | ต้องรัน server ตลอด, login/sync เป็นแหล่ง bug, ผู้ใช้คนเดียวไม่จำเป็น | ยกเลิกตามมติเจ้าของ |
| **Local-first + ส่งออกไฟล์ (เลือก)** | ไม่มี server ให้ดูแล, ใช้ offline ได้ 100%, ย้ายเครื่องด้วยไฟล์เดียว, AC ตรวจได้ด้วย test จริง | วิเคราะห์บนจอใหญ่ต้อง export เอง (เฟส analytics บนเครื่องอยู่ใน backlog) | **เลือก** |
| **Local-first + sync กับ iCloud** | สำรองอัตโนมัติ | iCloud entitlement เกิน Apple ID ฟรี (ADR-0001 ห้ามใช้), ต้องมี backend รูปแบบใหม่ | ปฏิเสธ |
| **WatermelonDB/Realm/Oplog sync engine** | sync อัตโนมัติถ้าวันหน้ากลับมามี server | ซับซ้อนเกินความต้องการ, ยังต้องมี server อยู่ดี | ปฏิเสธ |

## ผลกระทบ

**ทำ:**
- `mobile/` เป็นแอปเต็มรูป: จดด่วน, รายการด่วน, หน้า ข้อมูล (สำรอง/นำเข้า), widget — ทุกจออ่านเขียน SQLite บนเครื่อง (`mobile/src/lib/db.ts` schema + `db-native.ts` connection expo-sqlite, SQL layer รันบน node:sqlite ใน vitest ได้)
- Server artifacts ถูกลบออกจากแอป: `api.ts`, `offline-queue.ts`, `use-sync-queue.ts`, `login.tsx`, `OfflineBanner` — คู่สาย API หมด
- ไฟล์สำรอง JSON: `{format, version, exported_at, data:{categories, transactions, keyword_categories}}` — idempotent import (AC4.2/4.3 ตรวจด้วย test)
- Converter NiSK ในแอป (`mobile/src/lib/backup-files.ts`) — เจ้าของนำเข้าเองได้โดยไม่ต้องใช้ Terminal
- คู่มือ build (`docs/native-build-guide.md`) อัปเดต: native module ใหม่ 3 ตัว (expo-sqlite, expo-file-system, expo-sharing) ต้อง build เต็มรอบ + release build ไม่พึ่ง Metro

**ไม่ทำ / เปลี่ยนจาก ADR-0001:**
- **โมเดล companion/sync ยกเลิก** — ADR-0001 ข้อ "Offline queue … sync ขึ้น API เดิม" และ "เว็บ money.quantumatr.com อยู่ต่อ" ไม่ใช้ต่อใน v1 ของแอป (เว็บยัง deploy ค้างไว้จนกว่าจะปิดจริง แต่แอปไม่พูดกับมัน)
- NiSK **หยุด (stop) ไม่ลบ** — backup DB เก็บไว้บน server (`/home/quantum-deploy/backups/expense-tracker-2026-11-11.db`) เผื่อย้อน — การลบ container/ข้อมูลเป็นมติแยกของเจ้าของ
- v1.2 หัวข้อยกเลิก (recurring/วิธีจ่าย/streak) ยังอยู่ backlog เดิม — เพิ่ม offline sync ลงในรายการที่ไม่ต้องทำอีกต่อไป

**ความเสี่ยงที่ยอมรับ:**
- ข้อมูลอยู่เฉพาะเครื่อง — เครื่องหาย/ล้างเครื่องโดยไม่ได้ export = ข้อมูลหาย (บรรเทา: จอ ข้อมูลทำ export ง่าย คู่มือแนะให้สำรองประจำ — ถ้าเจ้าของอยากได้สำรองอัตโนมัติค่อยเปิดใบใหม่)
- migration SQLite ฝั่งแอปยังไม่มีรอบจริงบนเครื่อง (PRAGMA user_version วางโครงไว้แล้ว รอใช้เฟสถัดไป)
