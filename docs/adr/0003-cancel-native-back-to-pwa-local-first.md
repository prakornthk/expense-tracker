# ADR-0003: ยกเลิกสาย native — กลับสู่ PWA local-first บนโค้ด web ชุดเดียว

- สถานะ: **ยอมรับแล้ว** (มติเจ้าของ — grill 2026-11-29, ล็อกแล้ว ห้ามเปลี่ยนไม่ถาม)
- วันที่: 2026-11-29
- ใบงานที่เกี่ยวข้อง: ATLA-811 (scope + AC), ATLA-615 (ใบแม้ native), ATLA-637/638 (W1 local-first core), ATLA-639 (W2 design), ATLA-640 (token ตัวแปร B)
- ปรับปรุง: ADR-0001 และ ADR-0002 **ทั้งคู่** — สาย native (RN + Expo + Swift widget) ยุติทั้งหมด

## บริบท

ADR-0001 เลือก React Native + Expo companion และ ADR-0002 ปรับเป็น native ล้วน local-first (SQLite บนเครื่องผ่าน expo-sqlite) หลังผ่าน W1 (PR #17) พบต้นทุนการใช้จริงที่เจ้าของยอมไม่ได้:

- build/sign ต้องใช้ Mac เป็นประจำ ขัดขวางการอัปเดตแอป
- Apple ID ฟรี: แอปหมดอายุทุก 7 วัน — ต้อง resign ด้วย AltStore/SideStore สม่ำเสมอ ไม่คุ้มกับการใช้จดรายรับ-รายจ่ายรายวัน
- โค้ดแตกสองชุด (web + mobile) — ทุก feature ต้องทำซ้ำ 2 ที่

เจ้าของตัดสินใจ (grill 2026-11-29): ยกเลิกสาย native ทั้งหมด กลับไปใช้งานบน iPhone ผ่าน **PWA** — เครื่องเดียว (iPhone), local-first ในเบราว์เซอร์ (IndexedDB), ไม่มี server ไม่มี login ไม่มี sync ยอมเสีย Home Screen widget และความรู้สึก native (iOS PWA ทำ widget ไม่ได้ — รับทราบแล้ว)

## มติ (ล็อก 11 ข้อ — สรุปที่กระทบโครงสร้าง)

1. ยกเลิก native ทั้งหมด — โค้ด `mobile/` + Swift widget เก็บครบบน branch `native-archive` (ห้ามลบ history) โค้ดหลักเป็น web ล้วน
2. ใช้เครื่องเดียว (iPhone) — local-first บน IndexedDB ไม่มี server/API/auth/sync
3. ไม่เปิด NiSK backend กลับ — deploy เป็น **static hosting** ที่ money.quantumatr.com เท่านั้น
4. ดีไซน์พอร์ตจาก W2 (ATLA-639) — 5 จอ: จดด่วน, รายการ, ข้อมูล, onboarding ×2 — shadcn + IBM Plex Sans Thai (bundled) + token ตัวแปร B (bright + emerald, ATLA-640)
5. Import ประวัติจาก NiSK backup ครั้งเดียว — amount เป็นสตางค์ **÷100 ที่ converter** แอปเก็บยอดเป็นบาท
6. Keyword learning ตรง logic เดิม (`lib/keywords.ts` + W1) + เรียนโน้ตทั้งประโยคเป็นคำใหม่
7. PWA เต็มรูปแบบ — service worker + manifest, offline จริง, Add to Home Screen บน iOS ได้
8. Analytics/กราฟเชิงลึกยังอยู่นอกขอบเขตรอบนี้ — จอ "ข้อมูล" แบบ W2 พอ

## ทางเลือกที่พิจารณา

| ทางเลือก | ข้อดี | ข้อเสีย | ผล |
|---|---|---|---|
| **ต่อ native (ADR-0002 เดิม)** | ประสบการณ์ iOS เต็มที่, มี widget | build/sign บน Mac ขัดขวาง, resign ทุก 7 วัน, โค้ดสองชุด | ยกเลิกตามมติเจ้าของ |
| **PWA local-first (บน repo เดิม)** | โค้ดชุดเดียว, deploy static ไม่มี server, อัปเดตทันทีไม่ต้อง build/sign, offline จริงด้วย SW + IndexedDB | ไม่มี widget, ความรู้สึก native น้อยกว่า | **เลือก** |
| **App Store ($99/ปี) + คง native** | แจกจ่ายปกติ ไม่ต้อง resign | เสียค่าต่อปี, ยังต้อง build บน Mac ทุกรอบ, โค้ดสองชุดคงเดิม | ปฏิเสธ |

## ผลกระทบ

**ทำ:**
- Branch `native-archive` เก็บโค้ด native เดิมครบทุกไฟล์ (`mobile/` รวม Swift widget ที่ `mobile/plugins/expense-widget/`) — อ้างอิงย้อนหลังได้ ไม่มี history ถูกลบ
- Web บน branch หลักเป็น static export (`next.config.ts`: `output: "export"`) — ไม่มี `app/api`, ไม่มี login, ไม่มี `proxy.ts`
- Local-first core บน IndexedDB (`lib/idb.ts` + `lib/local-store.ts`) — โครงตารางตรง migration เดิม (categories / transactions / keyword_categories + client_id)
- Import จาก backup ของ server เก่าในแอป (จอ "ข้อมูล") — sql.js อ่าน .db ในเบราว์เซอร์, wasm bundled ใน repo
- PWA: service worker cache-first (offline ทุกจอหลังโหลดครั้งแรก) + manifest + apple-touch-icon

**ไม่ทำ / ยกเลิก:**
- `mobile/`, Expo, Swift widget, offline queue ไปหา server, ทุก flow ที่เรียก API — ตัดออกจาก branch หลัก
- ไม่เปิด backend/process ใด ๆ บน NiSK — hosting เป็น static ล้วน

**ความเสี่ยงที่ยอมรับ:**
- iOS PWA ไม่มี widget และบาง integration ระดับ OS (รับทราบแล้วในมติ)
- IndexedDB ผูกกับเบราว์เซอร์/โหมดนิรภัยของ Safari — ต้องใช้ "เพิ่มไปที่ Home Screen" เพื่อ storage แบบถาวร และสำรองด้วยไฟล์ JSON เป็นประจำ
