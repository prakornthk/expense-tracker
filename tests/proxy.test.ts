import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "@/proxy";
import { createSessionToken, SESSION_COOKIE } from "@/lib/auth";

function request(path: string, cookie?: string): NextRequest {
  const headers = new Headers();
  if (cookie !== undefined) headers.set("cookie", cookie);
  return new NextRequest(`http://localhost:3000${path}`, { headers });
}

describe("proxy (auth gate)", () => {
  it("ไม่มี cookie → หน้าเว็บ redirect ไป /login", async () => {
    const response = await proxy(request("/"));
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toContain("/login");
  });

  it("ไม่มี cookie → API คืน 401", async () => {
    const response = await proxy(request("/api/categories"));
    expect(response.status).toBe(401);
  });

  it("cookie ปลอม (garbage) → API คืน 401 ไม่ bypass", async () => {
    const response = await proxy(
      request("/api/categories", `${SESSION_COOKIE}=garbage-not-a-token`)
    );
    expect(response.status).toBe(401);
  });

  it("cookie ปลอม → หน้าเว็บ redirect ไป /login ไม่ยิง render", async () => {
    const response = await proxy(
      request("/", `${SESSION_COOKIE}=garbage-not-a-token`)
    );
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toContain("/login");
  });

  it("token รูปแบบถูกแต่ signature ผิด → 401", async () => {
    const token = await createSessionToken();
    const [payload, signature] = token.split(".");
    const forgedSig = signature.slice(0, -2) + "00";
    const response = await proxy(
      request("/api/categories", `${SESSION_COOKIE}=${payload}.${forgedSig}`)
    );
    expect(response.status).toBe(401);
  });

  it("token จาก login จริง → ผ่านไป route ต่อ", async () => {
    const token = await createSessionToken();
    const response = await proxy(
      request("/", `${SESSION_COOKIE}=${token}`)
    );
    expect(response.status).toBe(200);
  });
});
