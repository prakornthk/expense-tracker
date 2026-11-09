#!/usr/bin/env bash
# Backup SQLite DB ของ expense-tracker จาก container ที่รันอยู่
# ใช้ better-sqlite3 online backup API (ปลอดภัยแม้แอปกำลังเขียนข้อมูล)
#
# Usage: scripts/backup.sh [keep]
#   keep  = จำนวนไฟล์ backup ที่เก็บไว้ (default 14)
#
# Env override:
#   EXPENSE_TRACKER_CONTAINER   ชื่อ container   (default expense-tracker)
#   EXPENSE_TRACKER_BACKUP_DIR  โฟลเดอร์บน host  (default ./data/backups)
#
# ตั้ง cron เช่น:  10 2 * * * cd /path/to/expense-tracker && ./scripts/backup.sh 14 >> ./data/backups/backup.log 2>&1
set -euo pipefail

KEEP="${1:-14}"
CONTAINER="${EXPENSE_TRACKER_CONTAINER:-expense-tracker}"
BACKUP_DIR="${EXPENSE_TRACKER_BACKUP_DIR:-./data/backups}"
STAMP="$(date +%Y%m%d-%H%M%S)"

mkdir -p "$BACKUP_DIR"

docker exec "$CONTAINER" node -e '
  const Database = require("better-sqlite3");
  const db = new Database(process.env.DB_PATH || "/data/expense.db", { readonly: true });
  db.backup("/data/backups/expense-" + process.argv[1] + ".db")
    .then(() => { db.close(); console.log("backup ok"); })
    .catch((e) => { console.error(e); process.exit(1); });
' "$STAMP"

# ไฟล์ปรากฏบน host ทันทีผ่าน bind mount ./data:/data (path เดียวกัน)
# ตรวจความถูกต้องของไฟล์ที่ได้
docker exec "$CONTAINER" node -e '
  const Database = require("better-sqlite3");
  const db = new Database("/data/backups/expense-" + process.argv[1] + ".db", { readonly: true });
  const row = db.pragma("integrity_check", { simple: true });
  db.close();
  if (row !== "ok") { console.error("integrity_check: " + row); process.exit(1); }
  console.log("integrity ok");
' "$STAMP"

# เก็บไว้เท่าที่กำหนด
ls -1t "$BACKUP_DIR"/expense-*.db 2>/dev/null | tail -n +"$((KEEP + 1))" | while read -r f; do
  rm -f "$f"; echo "pruned $f"
done

echo "$(date -Is) backup expense-$STAMP.db completed (keep $KEEP)"
