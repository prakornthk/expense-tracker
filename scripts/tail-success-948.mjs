#!/usr/bin/env node
/**
 * เกลาปลายก้านเช็ค S1 (รอบ 2 ต่อเนื่อง) — ปลายก้าน (162.719,-150.75) ยื่นเกินมุม
 * กล่องหลังโค้งมน ทำให้เห็น cap นูนออกนอกเส้น ดึงเข้ามาให้จมในแถบขอบมุมโค้ง
 */
import { readFileSync, writeFileSync } from "node:fs";

const files = [
  new URL("../components/lottie/success-light.json", import.meta.url),
  new URL("../components/lottie/success-dark.json", import.meta.url),
];

for (const file of files) {
  const j = JSON.parse(readFileSync(file, "utf-8"));
  const check = j.layers.find((l) => l.ind === 1);
  const path = check.shapes.find((s) => s.ty === "gr").it.find((it) => it.ty === "sh");
  const v = path.ks.k.v;
  if (v[2][0] !== 162.719 || v[2][1] !== -150.75) throw new Error(`tail ${v[2]}`);
  v[2] = [148, -136];
  writeFileSync(file, JSON.stringify(j) + "\n");
  console.log("tail trimmed", file.pathname.split("/").pop());
}
