# DEPLOY.md — Runbook deploy Expense Tracker บน VPS "NiSK"

## สถานะ production (เป้าหมาย)

| Component | Value |
|---|---|
| URL | https://money.quantumatr.com (HTTPS, ผ่าน Cloudflare) |
| Host | shared VPS "NiSK" — เครื่องเดียวกับ quantum-atr (ดู SSH host/port/user/key ที่ issue **ATLA-533**) |
| App container | `expense-tracker` — Next.js prod build (`npm start`, port 3000 ใน container) |
| Loopback port | `127.0.0.1:3010` (nginx บน host ทำ proxy + TLS) |
| ฐานข้อมูล | SQLite ที่ `/data/expense.db` ใน volume bind mount `./data` บน host |
| Auto-start | `restart: unless-stopped` + Docker เปิดเมื่อ boot (`systemctl is-enabled docker`) |
| Backup | `scripts/backup.sh` — cron รายวัน, เก็บ 14 ไฟล์, เก็บที่ `./data/backups/` |

> **Secrets ไม่อยู่ในไฟล์นี้** — SSH access, `AUTH_PASSWORD`, `AUTH_SECRET`, Cloudflare API
> token ทั้งหมดอยู่นอก repo (Multica issue ATLA-533 / secret store ของเจ้าของ) ห้ามคัดลอก
> ลง repo, issue, comment หรือ log ทุกกรณี

> **Shared host warning:** NiSK รัน container ของโปรเจกต์อื่น 25+ ตัว (quantum-atr,
> por88, gaikai, …) — ห้ามแตะ container/ไฟล์/port ของงานอื่นเด็ดขาด

## Deploy ครั้งแรก

รันบน host ที่ path เช่น `/var/www/html/money.quantumatr.com/`:

```bash
# 1. ดึงโค้ด
git clone https://github.com/prakornthk/expense-tracker.git
cd expense-tracker

# 2. ไฟล์ env (ค่าจริงจาก secret store — ห้าม commit)
cat > .env <<'EOF'
AUTH_PASSWORD=<จาก secret>
AUTH_SECRET=<จาก secret: openssl rand -hex 32>
EOF
chmod 600 .env

# 3. Build + รัน (build กินทรัพยากร — กำหนด memory ไม่ให้กระทบเครื่องร่วม)
DOCKER_BUILDKIT=1 docker compose build --build-arg NODE_OPTIONS=--max-old-space-size=2048
docker compose up -d

# 4. ตรวจสุขภาพ
docker compose ps                    # status ต้อง healthy
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3010/login   # ต้องได้ 200
docker compose logs --tail 50 expense-tracker
```

หมายเหตุ: ไม่ต้องรัน `npm run db:migrate` แยก — แอป migrate + seed 8 หมวดเริ่มต้นเอง
ครั้งแรกที่เชื่อม DB (`lib/db.ts`)

**Ownership ของ `./data` (สำคัญ):** container รันด้วย user `node` (uid/gid 1000) —
ถ้า bind mount dir บน host เป็น owner อื่น SQLite จะเปิด DB ไม่ได้
(`SqliteError: unable to open database file`) ให้รัน `chown -R 1000:1000 ./data`
หลังสร้าง dir ก่อน `docker compose up` ครั้งแรก

## Deploy รอบถัด ๆ ไป (update)

```bash
cd /var/www/html/money.quantumatr.com/expense-tracker
./scripts/backup.sh                        # กติกา: backup ก่อน deploy ทุกครั้ง
git fetch && git checkout <commit-sha>     # SHA ที่ Ash approve แล้วเท่านั้น
DOCKER_BUILDKIT=1 docker compose build --build-arg NODE_OPTIONS=--max-old-space-size=2048
docker compose up -d
docker compose ps && curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3010/login
```

Rollback = `git checkout <sha-เดิม>` + rebuild + `up -d` (DB เป็น SQLite ไฟล์เดียว
บน volume — migration เป็น additive จึง rollback ไม่ต้องแตะข้อมูล)

## Restart / ดู log

```bash
docker compose restart expense-tracker
docker compose logs -f --tail 100 expense-tracker
```

**Log noise ที่ไม่ต้องตกใจ:** ทุก request ที่ `/`, `/audit`, `/review` จะมีบล็อก
`Error: Route "/...": Next.js encountered the unstable value new Date() while
prerendering` — benign, Next ตกไป dynamic pass แล้ว render ถูกต้อง (ตรวจแล้วที่ head
`becb737`, ยืนยันโดย Ash ที่ ATLA-587) ถ้าจะให้เงียบต้องแก้โค้ด 3 หน้าเป็น
`export const dynamic = "force-dynamic"` — เป็นของ Zaahen ไม่ใช่งาน deploy

## DNS + SSL (money.quantumatr.com ผ่าน Cloudflare API)

ทำผ่าน Cloudflare API **โดยใช้ token จาก secret store เท่านั้น** (export ชั่วคราวใน
shell, ห้ามพิมพ์ลงไฟล์/log ใด ๆ):

1. **DNS A record**: `money` → `143.42.71.231` (หรือ IP ปัจจุบันของ NiSK), proxied
   (`"proxied": true`) — Cloudflare ให้ edge TLS อัตโนมัติ
2. **Origin TLS**: nginx บน host จบ TLS ฝั่ง origin ด้วย cert ที่ `/etc/nginx/ssl/`
   (pattern เดียวกับ `app.quantumatr.com`) หรือใช้ Cloudflare Origin Certificate
   สร้างผ่าน API — อย่างใดอย่างหนึ่งต้องมีเพราะ mode ของ zone อาจเป็น Full
3. **nginx vhost**: ใช้ตัวอย่างที่ `deploy/nginx-money.quantumatr.com.conf.example`
   → คัดลอกเป็น `/etc/nginx/sites-available/money.quantumatr.com`, แก้ path cert ให้
   ตรง, `ln -s` เข้า `sites-enabled`, รัน `nginx -t` **ก่อน** `systemctl reload nginx`
   — ถ้า `nginx -t` ไม่ผ่านห้าม reload
4. ตรวจจากภายนอก: `curl -sI https://money.quantumatr.com/login` → 200 + SSL valid

## Backup + Restore

**Backup** (cron รายวัน เช่น 02:10):

```bash
crontab -e
# 10 2 * * * cd /var/www/html/money.quantumatr.com/expense-tracker && ./scripts/backup.sh 14 >> ./data/backups/backup.log 2>&1
```

สคริปต์ใช้ better-sqlite3 online backup API — ปลอดภัยแม้แอปกำลังเขียน, ตรวจ
`PRAGMA integrity_check` ให้ทุกไฟล์, prune เกิน 14 ไฟล์เอง

**Restore** (ทดสอบแล้วอย่างน้อย 1 ครั้ง — บันทึกวันที่ที่ทดสอบไว้ท้ายไฟล์นี้):

```bash
docker compose stop expense-tracker
rm -f data/expense.db-wal data/expense.db-shm        # ไฟล์ sidecar ของ WAL ต้องลบคู่กัน
cp data/backups/expense-<stamp>.db data/expense.db
docker compose start expense-tracker
docker compose logs --tail 20 expense-tracker   # ต้องกลับมา healthy
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3010/login   # 200
```

> ทดสอบ restore แล้วบน image จริง (local, 2026-11-09 — head `becb737`): backup มี
> 1 รายการจดด่วน, restore สลับไฟล์, `integrity_check` = ok, แอปกลับมาตอบ 200 —
> ยังต้องทดสอบซ้ำบน NiSK จริงตาม AC ของ ATLA-588

## ตรวจ auto-start หลัง reboot

```bash
systemctl is-enabled docker        # ต้อง enabled
docker compose ps                  # หลัง reboot ต้องกลับมา healthy เอง
```

## บันทึกการทดสอบ restore

- (ยังไม่บันทึก — จะกรอกหลังทำจริงบน NiSK ตาม AC ข้อสุดท้ายของ ATLA-588)
