import { describe, expect, it } from "vitest";
import {
  createTransaction,
  getTransactionByClientId,
  listTransactions,
} from "@/lib/transactions";
import { validateTransactionBody } from "@/lib/transaction-input";

/** AC ข้อ 3 (ATLA-611): sync ต้อง idempotent — client_id ซ้ำ = แถวเดิม ไม่เกิดรายการซ้ำ */
describe("sync idempotency (client_id)", () => {
  it("จด offline 2 รายการ มี client_id ต่างกัน → sync ครบ 2 รายการ", () => {
    createTransaction({
      amount: 6000,
      type: "expense",
      category_id: null,
      date: "2026-11-09",
      note: "กาแฟ",
      client_id: "uuid-a",
    });
    createTransaction({
      amount: 2500,
      type: "expense",
      category_id: null,
      date: "2026-11-09",
      note: "รถเมล์",
      client_id: "uuid-b",
    });
    expect(listTransactions()).toHaveLength(2);
    expect(getTransactionByClientId("uuid-a")?.note).toBe("กาแฟ");
    expect(getTransactionByClientId("uuid-b")?.note).toBe("รถเมล์");
  });

  it("ส่ง client_id เดิมซ้ำ (sync retry) → ได้แถวเดิม ไม่เพิ่มรายการ (audit จับซ้ำไม่หลอก)", () => {
    const first = createTransaction({
      amount: 6000,
      type: "expense",
      category_id: null,
      date: "2026-11-09",
      note: "กาแฟ",
      client_id: "uuid-a",
    });
    const replay = createTransaction({
      amount: 6000,
      type: "expense",
      category_id: null,
      date: "2026-11-09",
      note: "กาแฟ",
      client_id: "uuid-a",
    });
    expect(replay.id).toBe(first.id);
    expect(listTransactions()).toHaveLength(1);
  });

  it("created_at ตามที่จดจริงบนเครื่อง (offline ยาว sync ทีหลัง เวลาไม่เพี้ยน)", () => {
    const created = createTransaction({
      amount: 12000,
      type: "expense",
      category_id: null,
      date: "2026-11-08",
      note: null,
      client_id: "uuid-c",
      created_at: "2026-11-08T04:30:00.000Z",
    });
    expect(created.created_at).toBe("2026-11-08T04:30:00.000Z");
  });

  it("จดออนไลน์ปกติ (ไม่มี client_id) → ไม่มี client_id ในแถว พฤติกรรมเดิม", () => {
    const created = createTransaction({
      amount: 6000,
      type: "expense",
      category_id: null,
      date: "2026-11-10",
      note: "ธรรมดา",
    });
    expect(created.client_id).toBeNull();
    expect(getTransactionByClientId("ไม่มีทางตรง")).toBeUndefined();
  });

  it("validateTransactionBody รับ client_id/created_at ได้ และปฏิเสธค่าที่ผิด", () => {
    const base = { amount: 6000, type: "expense" as const };
    const ok = validateTransactionBody({
      ...base,
      client_id: "uuid-x",
      created_at: "2026-11-10T01:00:00.000Z",
    });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.value.client_id).toBe("uuid-x");
      expect(ok.value.created_at).toBe("2026-11-10T01:00:00.000Z");
    }
    expect(validateTransactionBody({ ...base, client_id: "" }).ok).toBe(false);
    expect(validateTransactionBody({ ...base, client_id: 123 }).ok).toBe(false);
    expect(validateTransactionBody({ ...base, created_at: "not-a-date" }).ok).toBe(false);
    // ไม่ส่งมา = null (จดออนไลน์ปกติ)
    const plain = validateTransactionBody({ ...base });
    expect(plain.ok).toBe(true);
    if (plain.ok) {
      expect(plain.value.client_id).toBeNull();
      expect(plain.value.created_at).toBeNull();
    }
  });
});
