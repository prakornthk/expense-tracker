-- 002_client_id.sql — idempotent sync สำหรับ offline entry (ATLA-611)
-- รายการที่จด offline จะถือ client_id (UUID ฝั่ง client) ติดไปด้วย
-- sync ส่งซ้ำได้โดยไม่เกิดรายการซ้ำ: UNIQUE index + เจอ client_id เดิมคืนแถวเดิม
-- NULL (จดออนไลน์ปกติ) ไม่ติด UNIQUE กัน — SQLite ยอม NULL ซ้ำใน UNIQUE index

ALTER TABLE transactions ADD COLUMN client_id TEXT;

CREATE UNIQUE INDEX idx_transactions_client_id ON transactions(client_id);
