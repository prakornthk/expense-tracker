# Expense Tracker

WebApp จดและวิเคราะห์/audit รายรับ-รายจ่ายส่วนตัว (ผู้ใช้คนเดียว)
นิยามศัพท์และข้อตกลงของโดเมนดูที่ [GLOSSARY.md](./GLOSSARY.md)

## Stack

- Next.js (App Router) + TypeScript
- shadcn/ui + Tailwind CSS
- Framer Motion, Lucide icons
- SQLite (better-sqlite3), THB อย่างเดียว, timezone Asia/Bangkok
- UI ภาษาไทย, mobile-first

## เริ่มใช้งาน (local)

```bash
npm install
cp .env.example .env.local   # แล้วตั้ง AUTH_PASSWORD + AUTH_SECRET จริง
npm run db:migrate           # สร้าง DB + seed 8 หมวดเริ่มต้น
npm run dev
```

> `db/expense.db` (ค่าเริ่มต้น `./data/expense.db`) จะถูกสร้างและ migrate/seed อัตโนมัติเมื่อแอปเริ่มใช้งานครั้งแรกเช่นกัน

## Scripts

| คำสั่ง               | ความหมาย                          |
| -------------------- | --------------------------------- |
| `npm run dev`        | รัน dev server                    |
| `npm run build`      | build production                  |
| `npm run start`      | รัน production build              |
| `npm run test`       | รัน test suite (vitest)           |
| `npm run lint`       | eslint                            |
| `npm run db:migrate` | สร้าง/อัปเดต DB + seed หมวดเริ่มต้น |

## Environment variables

ดูทั้งหมดใน `.env.example`:

- `AUTH_PASSWORD` — รหัสผ่าน login (บังคับ)
- `AUTH_SECRET` — secret เซ็น session cookie HMAC-SHA256 (บังคับ)
- `DB_PATH` — ตำแหน่งไฟล์ SQLite (ไม่บังคับ, ค่าเริ่มต้น `./data/expense.db`)

## โครงสร้างสำคัญ

- `db/migrations/` — SQL migration (สร้างตาราง `transactions`, `categories`, `keyword_categories`)
- `db/seed.ts` — ชุดหมวดเริ่มต้น 8 หมวด + ชุด keyword→หมวด เริ่มต้น (seed ครั้งเดียวตอนติดตั้ง)
- `lib/db.ts` — connection + migration runner
- `lib/auth.ts` — session token (HMAC-SHA256) + ตรวจรหัสผ่าน
- `proxy.ts` — บังคับ login ทุกหน้า (ยังไม่ยืนยันตัวตน → redirect `/login`, API คืน 401)
- `lib/parser.ts` — ตัวตีความจดด่วน: ตัวเลขแรก = จำนวนเงิน (THB), ข้อความที่เหลือ = โน้ต, ทายหมวดจาก keyword
- `lib/transactions.ts` / `lib/keywords.ts` / `lib/categories.ts` — repo layer
- `components/quick-entry.tsx` — แถบจดด่วนติดทุกหน้า (พิมพ์ `60 กาแฟ` + Enter = บันทึกทันที, มีฟอร์มเต็ม)
- `app/api/quick-entry` — รับข้อความบรรทัดเดียว → ตีความ → บันทึกรายการ
- `app/api/transactions` — CRUD รายการ (แก้หมวดแล้วระบบเรียนรู้ keyword→หมวดใหม่อัตโนมัติ)
- `app/(app)/transactions` — หน้ารายการทั้งหมด (แก้ไข/ลบ)
- `app/(app)/categories` — CRUD หมวด
