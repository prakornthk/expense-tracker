/**
 * E1 (ATLA-950) — สร้าง Lottie แบตเตอรี่เติมไฟ 2 ธีม (light #047857 / dark #34d399)
 * ของไหลเข้า (fill ซ้าย→ขวา + bubble) + ขั้วประกาย (spark ที่ terminal) + สายฟ้าโผล่ตอนเต็ม
 * เล่น ~1.5 วิ (30fps × 45 เฟรม) — vector ล้วน ไม่มี text/image layer
 * ที่มา: original — เขียนเองใน repo ไม่มี asset จากภายนอก (license ฝังในไฟล์)
 * ใช้: node scripts/build-battery-950.mjs
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";

const FPS = 30;
const OP = 45; // 1.5 วิ
const DIR = join(process.cwd(), "components", "lottie");

const PALETTE = {
  light: {
    accent: [0.0157, 0.4706, 0.3412], // #047857 (emerald-700 — ATLA-822)
    bolt: [1, 1, 1], // ขาว บนของเหลวเขียว (accent-foreground light)
    variant: "light",
  },
  dark: {
    accent: [0.2039, 0.8275, 0.6], // #34d399 (emerald-400)
    bolt: [0.0353, 0.0353, 0.0431], // #09090b (accent-foreground dark)
    variant: "dark",
  },
};

const ease2 = { i: { x: [0.42, 0.42], y: [1, 1] }, o: { x: [0.58, 0.58], y: [0, 0] } };
const ease3 = { i: { x: [0.42, 0.42, 0.42], y: [1, 1, 1] }, o: { x: [0.58, 0.58, 0.58], y: [0, 0, 0] } };
const ease1 = { i: { x: [0.4], y: [1] }, o: { x: [0.6], y: [0] } };
const easeOut3 = { i: { x: [0.25, 0.25, 0.25], y: [1, 1, 1] }, o: { x: [0.7, 0.7, 0.7], y: [0, 0, 0] } };

const scaleKeys = (keys) => ({ a: 1, k: keys });
const to = (t, s) => ({ t, s });

const fill = (c) => ({ ty: "fl", c: { a: 0, k: [...c, 1] }, o: { a: 0, k: 100 } });
const fillSoft = (c) => ({ ty: "fl", c: { a: 0, k: [...c, 1] }, o: { a: 0, k: 14 } });
const stroke = (c, w) => ({ ty: "st", c: { a: 0, k: [...c, 1] }, o: { a: 0, k: 100 }, w: { a: 0, k: w }, lc: 2, lj: 2 });
const rect = (w, h, r) => ({ ty: "rc", d: 1, s: { a: 0, k: [w, h] }, p: { a: 0, k: [0, 0] }, r: { a: 0, k: r } });
const ellipse = (d) => ({ ty: "el", d: 1, s: { a: 0, k: [d, d] }, p: { a: 0, k: [0, 0] } });
const tr = (props) => ({
  ty: "tr",
  p: props.p ?? { a: 0, k: [0, 0] },
  a: props.a ?? { a: 0, k: [0, 0] },
  s: props.s ?? { a: 0, k: [100, 100, 100] },
  r: { a: 0, k: 0 },
  o: props.o ?? { a: 0, k: 100 },
  sk: { a: 0, k: 0 },
  sa: { a: 0, k: 0 },
});
const group = (it) => ({ ty: "gr", it });

function layer(ind, nm, shapes, ks = {}) {
  return {
    ddd: 0,
    ind,
    ty: 4,
    nm,
    sr: 1,
    ks: {
      o: { a: 0, k: 100 },
      r: { a: 0, k: 0 },
      p: { a: 0, k: [0, 0, 0] },
      a: { a: 0, k: [0, 0, 0] },
      s: { a: 0, k: [100, 100, 100] },
      ...ks,
    },
    ao: 0,
    shapes,
    ip: 0,
    op: OP,
    st: 0,
    bm: 0,
  };
}

/** สายฟ้า — polygon มาตรฐานกลาง origin */
const BOLT = {
  ty: "sh",
  ind: 0,
  ks: {
    a: 0,
    k: {
      i: [
        [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0],
      ],
      o: [
        [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0],
      ],
      v: [
        [10, -38], [-20, 4], [-4, 4], [-10, 38], [20, -4], [4, -4],
      ],
      c: true,
    },
  },
};

function buildBattery({ accent, bolt, variant }) {
  // ลำดับ layers: array[0] เรนเดอร์บนสุด (lottie-web วาดจากท้าย array ขึ้นก่อน)
  return {
    v: "5.12.1",
    fr: FPS,
    ip: 0,
    op: OP,
    w: 400,
    h: 400,
    nm: `ev-battery-charge-${variant}`,
    ddd: 0,
    license: {
      type: "original",
      name: "EV battery charge (ATLA-950)",
      author: "Zaahen — ATLA Delivery",
      source: "hand-authored vector Lottie created for this repository — no third-party asset, no CDN load",
      rights: "free to use within this project",
      variant,
    },
    assets: [],
    layers: [
      // ขั้วประกาย — วงกลม pop 3 จุดรอบ terminal (stagger)
      ...[
        { r: 8, x: 340, y: 184, t0: 2, t1: 13 },
        { r: 6, x: 350, y: 200, t0: 11, t1: 22 },
        { r: 8, x: 340, y: 216, t0: 20, t1: 31 },
      ].map(({ r, x, y, t0, t1 }, i) =>
        layer(1 + i, `spark-${i + 1}`, [
          group([
            ellipse(r * 2),
            fill(accent),
            tr({
              p: { a: 0, k: [x, y] },
              s: scaleKeys([
                { ...ease3, ...to(t0, [0, 0, 0]) },
                { ...easeOut3, ...to(Math.round((t0 + t1) / 2), [100, 100, 100]) },
                to(t1, [30, 30, 30]),
              ]),
              o: scaleKeys([
                { ...ease1, ...to(t0, [0]) },
                { ...ease1, ...to(Math.round((t0 + t1) / 2), [100]) },
                to(t1, [0]),
              ]),
            }),
          ]),
        ])
      ),
      // ขัวบวก (terminal)
      layer(4, "terminal", [
        group([rect(26, 44, 9), fill(accent), tr({ p: { a: 0, k: [315, 200] } })]),
      ]),
      // ตัวถังแบต — พื้น accent จาง 14% + เส้นขอบ
      layer(5, "body", [
        group([rect(220, 110, 30), fillSoft(accent), stroke(accent, 10), tr({ p: { a: 0, k: [192, 200] } })]),
      ]),
      // สายฟ้า — โผล่ตอนเติมเต็ม (pop เล็ก)
      layer(6, "bolt", [
        group([
          BOLT,
          fill(bolt),
          tr({
            p: { a: 0, k: [192, 200] },
            s: scaleKeys([
              { ...easeOut3, ...to(36, [60, 60, 60]) },
              { ...ease3, ...to(41, [108, 108, 108]) },
              to(44, [100, 100, 100]),
            ]),
            o: scaleKeys([
              { ...ease1, ...to(36, [0]) },
              to(40, [100]),
            ]),
          }),
        ]),
      ]),
      // bubble — ฟองของไหลเข้า 2 จุด ลอยขึ้นในของเหลว
      ...[
        { x: 150, t0: 6, t1: 24 },
        { x: 232, t0: 16, t1: 34 },
      ].map(({ x, t0, t1 }, i) =>
        layer(7 + i, `bubble-${i + 1}`, [
          group([
            ellipse(14),
            fill(bolt),
            tr({
              p: scaleKeys([
                { ...ease2, ...to(t0, [x, 238]) },
                to(t1, [x, 158]),
              ]),
              s: scaleKeys([
                { ...ease3, ...to(t0, [40, 40, 40]) },
                to(t1, [90, 90, 90]),
              ]),
              o: scaleKeys([
                { ...ease1, ...to(t0, [0]) },
                { ...ease1, ...to(Math.round((t0 + t1) / 2), [60]) },
                to(t1, [0]),
              ]),
            }),
          ]),
        ])
      ),
      // ของเหลวเติมไฟ — เติมจากซ้าย→ขวา (anchor ขอบซ้าย)
      layer(9, "liquid", [
        group([
          rect(196, 86, 10),
          fill(accent),
          tr({
            p: { a: 0, k: [94, 200] },
            a: { a: 0, k: [-98, 0] },
            s: scaleKeys([{ ...ease3, ...to(2, [0, 100, 100]) }, to(38, [100, 100, 100])]),
          }),
        ]),
      ]),
    ],
  };
}

for (const palette of Object.values(PALETTE)) {
  const json = JSON.stringify(buildBattery(palette));
  const file = join(DIR, `battery-${palette.variant}.json`);
  writeFileSync(file, json);
  console.log(file, Buffer.byteLength(json), "bytes");
}
