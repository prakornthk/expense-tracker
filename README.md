# Expense Tracker

A local-first, offline-capable personal expense PWA — Thai-language UI, THB only,
built for a single user with a privacy-first design: **no server, no account, no
tracking**. Your data lives entirely in your browser (IndexedDB) and never leaves
your device.

**Live demo:** https://money.quantumatr.com

## Highlights

- **One-line quick entry** — type `60 กาแฟ` and press Enter: the app parses the
  amount, matches the keyword against your categories, and learns the words you
  use most (พิมพ์บรรทัดเดียวจบ — แอปแยกจำนวน ทายหมวด และเรียนรู้คำที่คุณใช้ประจำ)
- **Monthly list** (`/list`) — a sliding month window with instant search, today's
  summary, and month navigation
- **Monthly review** (`/review`) — repeat-entry sweeps, uncategorized clean-up, and
  month-over-month comparison with hand-rolled SVG charts
- **EV charge log** (`/ev`) — record charging sessions (distance, Wh/km, price
  per kWh) with instant energy/cost calculation, session history, and a
  friendly battery mascot
- **Installable PWA** — service worker, offline-first, install to home screen on iOS/Android
- **Single-file backup** — export/restore everything as one JSON file, plus a
  one-shot importer for the legacy SQLite server database (`.db`)
- THB-only amounts stored as satang, `Asia/Bangkok` calendar — no currency or
  timezone surprises

## Screenshots

All screens below are rendered from a clean instance seeded with clearly-labeled
demo data (`Demo …` entries) — no real personal data is used anywhere in this README.

| List (`/list`) | Review (`/review`) | EV charge log (`/ev`) |
| --- | --- | --- |
| ![List screen](docs/screenshots/list.png) | ![Review screen](docs/screenshots/review.png) | ![EV charge log screen with battery mascot](docs/screenshots/ev.png) |

## AI-native development

This project is built end-to-end by autonomous coding agents — planning,
implementation, QA review, and ops — with the owner steering product decisions
and every change gated by tests and review. The working agreements live in the repo:

- [`AGENTS.md`](./AGENTS.md) — the agent workflow rules for this repository
- [`GLOSSARY.md`](./GLOSSARY.md) — the domain glossary that every line of code, UI,
  and schema must follow
- [`docs/adr/`](./docs/adr) — architecture decision records behind the
  server-to-local-first rewrite

## Tech stack

- Next.js (App Router) + TypeScript, static export (no server runtime)
- Tailwind CSS + shadcn/ui, Framer Motion, Lucide icons
- IndexedDB local store + sql.js (WASM) for legacy backup import
- Service worker PWA
- Vitest test suite

## Running locally

```bash
npm install
npm run dev      # http://localhost:3000
npm run test     # vitest suite
npm run build    # static export into out/
```

## License

[MIT](./LICENSE)

---

## สรุปภาษาไทย

**Expense Tracker** คือเว็บแอป (PWA) จดรายรับ-รายจ่ายส่วนตัว ผู้ใช้คนเดียว
ภาษาไทยทั้ง UI เก็บเงินบาทอย่างเดียว — **ไม่มี server ไม่มีบัญชี ไม่มีการติดตาม**
ข้อมูลทั้งหมดอยู่ในเบราว์เซอร์ของคุณเท่านั้น (IndexedDB) ใช้ได้แม้ออฟไลน์

- **จดด่วนบรรทัดเดียว** — พิมพ์ `60 กาแฟ` กด Enter แอปแยกจำนวน ทายหมวด
  และเรียนรู้คำที่คุณใช้ประจำให้เอง
- **ทบทวนรายเดือน** — สรุปยอด รายการซ้ำ รายการตกหมวด เทียบเดือนก่อน
- **บันทึกค่าเติมไฟ EV** — จด session เติมไฟ (ระยะทาง, Wh/km, ราคา/หน่วย)
  คำนวณพลังงาน-ค่าไฟให้ทันที พร้อมมาสคอตแบตเตอรี่
- **ติดตั้งเป็น PWA ได้** — ใช้ออฟไลน์ครบ สำรอง/ย้ายเครื่องด้วยไฟล์เดียว
- โปรเจกต์นี้พัฒนาโดยทีม coding agent อัตโนมัติแบบ end-to-end (ดู `AGENTS.md`)
  ศัพท์โดเมนทั้งหมดนิยามใน `GLOSSARY.md` และมติสถาปัตยกรรมจดเป็น ADR ใน `docs/adr/`

ทดลองใช้ได้ที่ https://money.quantumatr.com · โค้ดภายใต้สัญญาอนุญาต [MIT](./LICENSE)
