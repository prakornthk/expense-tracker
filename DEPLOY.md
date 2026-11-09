# DEPLOY.md — Runbook deploy Expense Tracker บน VPS "NiSK"

## สถานะ production (เป้าหมาย)

| Component | Value |
|---|---|
| URL | https://money.quantumatr.com (HTTPS, ผ่าน Cloudflare) |
| Host | shared VPS "NiSK" — เครื่องเดียวกับ quantum-atr (เข้าด้วย `ssh nisk-quantum`, กรง `quantum-deploy`, sudo เฉพาะ docker/nginx — ดู ATLA-533) |
| App container | `expense-tracker` — Next.js prod build (`npm start`, port 3000 ใน container) |
| Loopback port | `127.0.0.1:8120` (nginx บน host ทำ proxy + TLS — 3010/3012 ถูกใช้โดยงานอื่นแล้ว) |
| ฐานข้อมูล | SQLite ที่ `/data/expense.db` ใน volume bind mount `~/expense-tracker/data` บน host |
| Image | `expense-tracker:c68e4ac` — build ใน Hermes runtime แล้วย้ายด้วย `docker save | ssh ... docker load` (host ไม่มี GitHub credential สำหรับ repo private) |
| Cert | Cloudflare Origin CA wildcard `*.quantumatr.com` — ไฟล์เดียวกับ app.quantumatr.com ที่ `/etc/nginx/ssl/` |
| vhost | `/etc/nginx/quantum-vhosts/money.quantumatr.com.conf` (dir ที่กรง quantum-deploy เขียนได้, include ผ่าน `conf.d/quantum-include.conf`) |
| Auto-start | `restart: unless-stopped` + Docker เปิดเมื่อ boot (`systemctl is-enabled docker` = enabled) |
| Backup | `~/expense-tracker/backup.sh` — cron รายวัน 02:10 (crontab ของ quantum-deploy), เก็บ 14 ไฟล์, ที่ `data/backups/` |

> **Secrets ไม่อยู่ในไฟล์นี้** — SSH access, `AUTH_PASSWORD`, `AUTH_SECRET`, Cloudflare API
> token ทั้งหมดอยู่นอก repo (Multica issue ATLA-533 / secret store ของเจ้าของ) ห้ามคัดลอก
> ลง repo, issue, comment หรือ log ทุกกรณี

> **Shared host warning:** NiSK รัน container ของโปรเจกต์อื่น 25+ ตัว (quantum-atr,
> por88, gaikai, …) — ห้ามแตะ container/ไฟล์/port ของงานอื่นเด็ดขาด

## Deploy ครั้งแรก (เสร็จแล้ว 2026-11-09 — คงไว้อ้างอิงเชิงประวัติศาสตร์)

> **หมายเหตุ:** flow ด้านล่าง**ใช้ซ้ำกับกรง `quantum-deploy` ปัจจุบันไม่ได้** —
> host ไม่มี GitHub credential (repo private → `git clone` ไม่ได้) และ
> `quantum-deploy` ยิง docker ตรง ๆ ไม่ได้ (ต้อง `sudo -n docker …`) —
> การ deploy/update จริงใช้ flow "Deploy รอบถัด ๆ ไป" ด้านล่าง
> (build บน Hermes + `docker save | load`) เท่านั้น

รันใน home ของ `quantum-deploy` บน host (`~/expense-tracker/`):

```bash
# 1. ดึงโค้ด (ไม่ทำได้แล้วในกรงปัจจุบัน — ดูหมายเหตุด้านบน)
git clone https://github.com/prakornthk/expense-tracker.git
cd expense-tracker

# 2. ไฟล์ env (ค่าจริงจาก secret store — ห้าม commit)
cat > .env <<'EOF'
AUTH_PASSWORD=<จาก secret>
AUTH_SECRET=<จาก secret: openssl rand -hex 32>
EOF
chmod 600 .env

# 3. Build + รัน (build กินทรัพยากร — กำหนด memory ไม่ให้กระทบเครื่องร่วม)
DOCKER_BUILDKIT=1 sudo -n docker compose build --build-arg NODE_OPTIONS=--max-old-space-size=2048
sudo -n docker compose up -d

# 4. ตรวจสุขภาพ
sudo -n docker compose ps            # status ต้อง healthy
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8120/login   # ต้องได้ 200
sudo -n docker compose logs --tail 50 expense-tracker
```

หมายเหตุ: ไม่ต้องรัน `npm run db:migrate` แยก — แอป migrate + seed 8 หมวดเริ่มต้นเอง
ครั้งแรกที่เชื่อม DB (`lib/db.ts`)

**Ownership ของ `./data` (สำคัญ):** container รันด้วย user `node` (uid/gid 1000) —
ถ้า bind mount dir บน host เป็น owner อื่น SQLite จะเปิด DB ไม่ได้
(`SqliteError: unable to open database file`) ให้รัน `chown -R 1000:1000 ./data`
หลังสร้าง dir ก่อน `docker compose up` ครั้งแรก

## Deploy รอบถัด ๆ ไป (update)

Build image ใน Hermes runtime ที่ commit ที่ต้องการ (ต้องผ่าน Ash approve แล้วเท่านั้น) แล้วย้ายขึ้น host:

```bash
# บน Hermes (ใน checkout ของ repo)
docker build -t expense-tracker:<sha> .
docker save expense-tracker:<sha> | gzip | ssh nisk-quantum 'gunzip | sudo -n docker load'

# บน host — แก้ image tag ใน ~/expense-tracker/docker-compose.yml แล้วรันใหม่
ssh nisk-quantum
cd ~/expense-tracker && ./backup.sh            # กติกา: backup ก่อน deploy ทุกครั้ง
sed -i "s/expense-tracker:<sha-เก่า>/expense-tracker:<sha-ใหม่>/" docker-compose.yml
sudo -n docker compose up -d
sudo -n docker ps --filter name=expense-tracker --format "{{.Status}}"   # healthy
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8120/login     # 200
curl -s -o /dev/null -w "%{http_code}\n" https://money.quantumatr.com/login  # 200 จากภายนอก
```

Rollback = แก้ tag กลับเป็น image `<sha-เดิม>` (ยังอยู่บน host) + `up -d` (DB เป็น
SQLite ไฟล์เดียวบน volume — migration เป็น additive จึง rollback ไม่ต้องแตะข้อมูล)

## Restart / ดู log

```bash
sudo -n docker compose -f ~/expense-tracker/docker-compose.yml restart expense-tracker
sudo -n docker logs expense-tracker --tail 100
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
   (proxy_pass → `127.0.0.1:8120`) → วางไฟล์ที่ `/etc/nginx/quantum-vhosts/money.quantumatr.com.conf`
   (dir ที่กรง quantum-deploy เขียนได้ — nginx include อัตโนมัติผ่าน
   `conf.d/quantum-include.conf`, **ไม่ใช่**ระบบ `sites-available`/`sites-enabled`),
   แก้ path cert ให้ตรง cert wildcard ที่ `/etc/nginx/ssl/`, รัน `sudo -n nginx -t`
   **ก่อน** `sudo -n systemctl reload nginx` — ถ้า `nginx -t` ไม่ผ่านห้าม reload
   (reload ถูกปฏิเสธเอง config เดิมยังทำงานต่อ ไม่มี downtime)
4. ตรวจจากภายนอก: `curl -sI https://money.quantumatr.com/login` → 200 + SSL valid

## Backup + Restore

**Backup** (ติดตั้งแล้ว — cron รายวัน 02:10 ใน crontab ของ quantum-deploy บน NiSK):

```
10 2 * * * $HOME/expense-tracker/backup.sh 14 >> $HOME/expense-tracker/data/backups/backup.log 2>&1
```

สคริปต์ (host copy ที่ `~/expense-tracker/backup.sh`, ปรับจาก `scripts/backup.sh`
ใน repo ให้ใช้ `sudo -n docker`) ใช้ better-sqlite3 online backup API — ปลอดภัยแม้
แอปกำลังเขียน, ตรวจ `PRAGMA integrity_check` ทุกไฟล์, prune เกิน 14 ไฟล์เอง

**Restore** (ทดสอบแล้วบน NiSK จริง 2026-11-09 — ดูบันทึกท้ายไฟล์):

```bash
sudo -n docker stop expense-tracker
rm -f ~/expense-tracker/data/expense.db-wal ~/expense-tracker/data/expense.db-shm  # ไฟล์ sidecar ของ WAL ต้องลบคู่กัน
cp ~/expense-tracker/data/backups/expense-<stamp>.db ~/expense-tracker/data/expense.db   # ธรรมดา — ไฟล์ expense.db* เป็น owner quantum-deploy อยู่แล้ว (sudoers ไม่มี cp)
sudo -n docker start expense-tracker
sudo -n docker logs expense-tracker --tail 20   # ต้องกลับมา healthy
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8120/login   # 200
```

> ทดสอบ restore แล้วบน NiSK จริง — ดูรายละเอียดในหัวข้อ
> "บันทึกการทดสอบ restore" ท้ายไฟล์ (บันทึกเก็บไว้ที่เดียวกันเนื้อหา drift)

## ตรวจ auto-start หลัง reboot

```bash
systemctl is-enabled docker               # ต้อง enabled
sudo -n docker compose ps                 # หลัง reboot ต้องกลับมา healthy เอง
```

## บันทึกการทดสอบ restore

- 2026-11-09 บน NiSK (container `expense-tracker`, image `c68e4ac`): ใส่ 1 รายการ →
  backup → ใส่เพิ่มเป็น 2 → restore กลับ → เหลือ 1 ถูกต้อง, integrity ok, แอป 200
  ทั้ง loopback และ https://money.quantumatr.com (ผ่าน Anchor ใน ATLA-588)
