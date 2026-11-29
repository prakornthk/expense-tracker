import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Guard ตรงจุดที่ unit converter test จับไม่ได้ (gate AC7 รอบก่อน):
 * build browser ของ sql.js (exports field "browser" → dist/sql-wasm-browser.js)
 * ขอ wasm ชื่อ sql-wasm-browser.wasm — ต้อง ship ไฟล์ชื่อนั้นใน public/
 * ไม่อย่างนั้น import .db พังในเบราว์เซอร์ทุกตัว (locateFile → 404)
 */
describe("sql.js wasm asset สำหรับ browser", () => {
  it("exports browser ชี้ไฟล์ที่ขอ wasm ชื่อ sql-wasm-browser และมีไฟล์นั้นใน public/", () => {
    const pkgRoot = path.join(process.cwd(), "node_modules", "sql.js");
    const pkg = JSON.parse(fs.readFileSync(path.join(pkgRoot, "package.json"), "utf8"));
    const browserJs: string = pkg.exports?.["."]?.browser ?? pkg.browser;
    expect(browserJs).toContain("sql-wasm-browser.js");

    // ชื่อ wasm ที่ build browser นี้จะขอ (emscripten ฝังชื่อเป็น string literal)
    const js = fs.readFileSync(path.join(pkgRoot, browserJs), "utf8");
    const matches = [...js.matchAll(/['"]([A-Za-z0-9._-]+\.wasm)['"]/g)].map((m) => m[1]);
    expect(matches).toContain("sql-wasm-browser.wasm");
    const wasmName = "sql-wasm-browser.wasm";

    expect(fs.existsSync(path.join(process.cwd(), "public", wasmName))).toBe(true);
  });
});
