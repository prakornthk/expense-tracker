import { beforeEach } from "vitest";
import os from "node:os";
import fs from "node:fs";
import path from "node:path";
import { closeDb } from "@/lib/db";

beforeEach(() => {
  closeDb();
  process.env.DB_PATH = path.join(
    os.tmpdir(),
    `expense-test-${process.pid}-${Math.random().toString(36).slice(2)}.db`
  );
  process.env.AUTH_PASSWORD = "test-password";
  process.env.AUTH_SECRET = "test-secret-for-hmac-signing-long-enough";
  return () => {
    if (process.env.DB_PATH && fs.existsSync(process.env.DB_PATH)) {
      fs.rmSync(process.env.DB_PATH);
    }
  };
});
