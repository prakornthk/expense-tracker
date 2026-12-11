-- 001_init.sql — schema แรกของ Expense Tracker v1 (stage 1)
-- สกุลเงิน THB เท่านั้น, เขตเวลา Asia/Bangkok (ดู GLOSSARY.md)

CREATE TABLE categories (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT    NOT NULL UNIQUE,
  created_at TEXT    NOT NULL,
  updated_at TEXT    NOT NULL
);

CREATE TABLE transactions (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  amount         INTEGER NOT NULL,             -- หน่วยสตางค์ (1/100 THB) เพื่อเลี่ยงทศนิยมลอย
  type           TEXT    NOT NULL CHECK (type IN ('income', 'expense')),
  category_id    INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  date           TEXT    NOT NULL,             -- YYYY-MM-DD ตามปฏิทิน Asia/Bangkok
  note           TEXT,                         -- nullable
  payment_method TEXT,                         -- nullable — เก็บไว้ phase ถัดไป ห้ามโชว์ใน UI
  created_at     TEXT    NOT NULL,
  updated_at     TEXT    NOT NULL
);

CREATE INDEX idx_transactions_date ON transactions(date);
CREATE INDEX idx_transactions_category ON transactions(category_id);

-- ตารางเรียนรู้ keyword → หมวด (ใช้กับ Quick Entry ใน stage ถัดไป)
CREATE TABLE keyword_categories (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  keyword     TEXT    NOT NULL UNIQUE,
  category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  updated_at  TEXT    NOT NULL
);
