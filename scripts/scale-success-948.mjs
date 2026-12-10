#!/usr/bin/env node
/**
 * ย่อ + เกลา S1 (ATLA-948 รอบ 2) — แก้ success-light.json / success-dark.json
 * ที่มา/license คงเดิม (Green check mark icon — Abdul Latif, Lottie Simple License)
 * สิ่งที่แก้: ย่อทุก layer เหลือ 70% | มุมกล่อง r 16→44 | stroke กล่อง/เช็ค เปลี่ยน
 * cap/join เป็นมุมมน (lc/lj=2) | มุมโค้ง ring ใหญ่ขึ้น (handle 17.18→24, 35.023→44)
 */
import { readFileSync, writeFileSync } from "node:fs";

const SCALE = 70;
const files = [
  new URL("../components/lottie/success-light.json", import.meta.url),
  new URL("../components/lottie/success-dark.json", import.meta.url),
];

for (const file of files) {
  const j = JSON.parse(readFileSync(file, "utf-8"));
  const layers = j.layers;
  if (layers.length !== 3) throw new Error(`layer count ${layers.length}`);

  // 1) ย่อทุก layer → 70%
  for (const l of layers) {
    const s = l.ks.s.k;
    if (!(s[0] === 100 || s[0] === 102) || s[2] !== 100) throw new Error(`scale ${s}`);
    l.ks.s.k = [SCALE, SCALE, 100];
  }

  const byInd = Object.fromEntries(layers.map((l) => [l.ind, l]));

  // 2) กล่อง (ind 2): มุมมนขึ้น + stroke cap/join มน
  const box = byInd[2];
  const boxGroup = box.shapes.find((s) => s.ty === "gr");
  const rect = boxGroup.it.find((it) => it.ty === "rc");
  if (rect.r.k !== 16) throw new Error(`rect r ${rect.r.k}`);
  rect.r.k = 44;
  const boxStroke = boxGroup.it.find((it) => it.ty === "st");
  if (boxStroke.lc !== 1 || boxStroke.lj !== 1) throw new Error(`box stroke cap ${boxStroke.lc}/${boxStroke.lj}`);
  boxStroke.lc = 2;
  boxStroke.lj = 2;

  // 3) เช็ค (ind 1): join มน (cap เป็นมนอยู่แล้ว)
  const check = byInd[1];
  const checkStroke = check.shapes.find((s) => s.ty === "gr").it.find((it) => it.ty === "st");
  if (checkStroke.lc !== 2 || checkStroke.lj !== 1) throw new Error(`check stroke ${checkStroke.lc}/${checkStroke.lj}`);
  checkStroke.lj = 2;

  // 4) ring (ind 3): มุมโค้งละมุนขึ้น — ขยาย handle ของ 2 path
  const ring = byInd[3];
  const paths = ring.shapes.find((s) => s.ty === "gr").it.filter((it) => it.ty === "sh");
  if (paths.length !== 2) throw new Error(`ring paths ${paths.length}`);
  const bump = (handle) =>
    handle.map((pair) => pair.map((v) => {
      if (v === 0) return 0;
      if (Math.abs(Math.abs(v) - 17.18) < 0.01) return (Math.sign(v) * 24);
      if (Math.abs(Math.abs(v) - 35.023) < 0.01) return (Math.sign(v) * 44);
      throw new Error(`unexpected handle ${v}`);
    }));
  for (const p of paths) {
    p.ks.k.i = bump(p.ks.k.i);
    p.ks.k.o = bump(p.ks.k.o);
  }

  writeFileSync(file, JSON.stringify(j) + "\n");
  console.log("edited", file.pathname.split("/").pop());
}
