import { describe, expect, it } from "vitest";
import {
  checkPassword,
  createSessionToken,
  verifySessionToken,
} from "@/lib/auth";

describe("auth", () => {
  it("สร้าง token และ verify ผ่าน", async () => {
    const token = await createSessionToken();
    expect(await verifySessionToken(token)).toBe(true);
  });

  it("token ที่แก้ signature → reject", async () => {
    const token = await createSessionToken();
    const [payload] = token.split(".");
    const forged = `${payload}.deadbeef${token.split(".")[1].slice(8)}`;
    expect(await verifySessionToken(forged)).toBe(false);
  });

  it("token ที่หมดอายุแล้ว → reject", async () => {
    const past = new Date(Date.now() - 61 * 1000);
    // token อายุ 30 วัน — จำลองหมดอายุด้วยการ verify ที่เวลาอนาคต 31 วัน
    const token = await createSessionToken(past);
    const future = new Date(Date.now() + 31 * 24 * 60 * 60 * 1000);
    expect(await verifySessionToken(token, future)).toBe(false);
  });

  it("token รูปแบบเพี้ยน → reject", async () => {
    expect(await verifySessionToken(undefined)).toBe(false);
    expect(await verifySessionToken("")).toBe(false);
    expect(await verifySessionToken("not-a-token")).toBe(false);
    expect(await verifySessionToken("abc.xyz-not-hex")).toBe(false);
  });

  it("รหัสผ่านถูก/ผิด", async () => {
    expect(await checkPassword("test-password")).toBe(true);
    expect(await checkPassword("wrong")).toBe(false);
    expect(await checkPassword("")).toBe(false);
  });
});
