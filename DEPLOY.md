# DEPLOY.md — Expense Tracker (PWA local-first, static export)

> ตั้งแต่ ATLA-811 (มติล็อก 2026-11-29) แอปเป็น **static export ล้วน** (`npm run build` → `out/`)
> ไม่มี server, ไม่มี Node process, ไม่มีฐานข้อมูลฝั่ง server — ข้อมูลทั้งหมดอยู่ใน IndexedDB
> ของเบราว์เซอร์ผู้ใช้ (ADR-0003) ไฟล์ deploy ยุค server (Dockerfile/docker-compose/nginx vhost)
> ถูกลบแล้ว — **ห้ามนำ config เก่ากลับมาใช้** (จะเปิด backend ที่ไม่มีอยู่)

## Build

```bash
npm ci
npm run build        # next build (static export) + scripts/build-sw.mjs ฉีด asset list ลง out/sw.js
```

ผลลัพธ์: โฟลเดอร์ `out/` — ไฟล์ static ทั้งหมด พร้อม service worker, manifest, icons

## Deploy (ขอบเขตของ Anchor — S8)

อัปโหลด/ซิงก์เนื้อหา `out/` ขึ้น host เดิมบน NiSK ให้ nginx serve เป็น static files
ที่ https://money.quantumatr.com (TLS ผ่าน Cloudflare เดิม) โดยต้องมีเงื่อนไข:

- **SPA routing**: จอทั้งหมดเป็น path แบบ clean URL (`/list`, `/edit`, `/data`, `/onboarding`)
  ไฟล์จริงคือ `<path>.html` — nginx ต้องแมป `try_files $uri $uri.html $uri/ =404`
- **แคช**: `/_next/static/*` (มี hash ในชื่อไฟล์) แคชได้นาน; `sw.js`, `manifest.webmanifest`,
  `index.html` และ `*.html` ต้องไม่แคชนาน (SW ตรวจอัปเดตทุกครั้งที่ออนไลน์)
- **MIME**: `.wasm` ต้องได้ `application/wasm` (sql.js ใช้ตอน import backup server เก่า)

Secrets ไม่มีในแอปนี้อีกต่อไป (ไม่มี AUTH_PASSWORD/AUTH_SECRET) — ทุกอย่างรันในเครื่องผู้ใช้
