import { describe, expect, it } from "vitest";

import { auroraDark, auroraGradientDark, auroraGradientLight, auroraLight, auroraSurfaceText } from "./palette";
import { oklchToHex, oklchToRgba } from "./oklch";

// ค่า oklch ต้นทางคัดลอกมาจาก web `app/globals.css` — ห้ามแก้ (มติเจ้าของล็อก)
const lightSources = {
  income: { l: 0.55, c: 0.15, h: 168 },
  expense: { l: 0.52, c: 0.16, h: 30 },
  background: { l: 0.98, c: 0.01, h: 280 },
  foreground: { l: 0.2, c: 0.03, h: 285 },
  card: { l: 0.995, c: 0.004, h: 280 },
  cardForeground: { l: 0.2, c: 0.03, h: 285 },
  popover: { l: 0.995, c: 0.004, h: 280 },
  popoverForeground: { l: 0.2, c: 0.03, h: 285 },
  primary: { l: 0.54, c: 0.2, h: 290 },
  primaryForeground: { l: 0.985, c: 0.005, h: 290 },
  secondary: { l: 0.945, c: 0.02, h: 275 },
  secondaryForeground: { l: 0.3, c: 0.05, h: 280 },
  muted: { l: 0.95, c: 0.015, h: 275 },
  mutedForeground: { l: 0.5, c: 0.03, h: 282 },
  accent: { l: 0.93, c: 0.03, h: 275 },
  accentForeground: { l: 0.3, c: 0.07, h: 280 },
  destructive: { l: 0.577, c: 0.245, h: 27.325 },
  border: { l: 0.9, c: 0.015, h: 278 },
  input: { l: 0.9, c: 0.015, h: 278 },
  ring: { l: 0.6, c: 0.16, h: 285 },
  chart1: { l: 0.55, c: 0.2, h: 295 },
  chart2: { l: 0.55, c: 0.17, h: 260 },
  chart3: { l: 0.6, c: 0.12, h: 220 },
  chart4: { l: 0.62, c: 0.11, h: 190 },
  chart5: { l: 0.62, c: 0.13, h: 165 },
} as const;

const darkSources = {
  income: { l: 0.68, c: 0.15, h: 168 },
  expense: { l: 0.64, c: 0.15, h: 28 },
  background: { l: 0.16, c: 0.03, h: 282 },
  foreground: { l: 0.95, c: 0.015, h: 280 },
  card: { l: 0.21, c: 0.035, h: 282 },
  cardForeground: { l: 0.95, c: 0.015, h: 280 },
  popover: { l: 0.21, c: 0.035, h: 282 },
  popoverForeground: { l: 0.95, c: 0.015, h: 280 },
  primary: { l: 0.7, c: 0.16, h: 290 },
  primaryForeground: { l: 0.17, c: 0.04, h: 285 },
  secondary: { l: 0.27, c: 0.04, h: 280 },
  secondaryForeground: { l: 0.92, c: 0.02, h: 278 },
  muted: { l: 0.26, c: 0.035, h: 280 },
  mutedForeground: { l: 0.7, c: 0.03, h: 282 },
  accent: { l: 0.3, c: 0.05, h: 280 },
  accentForeground: { l: 0.93, c: 0.02, h: 278 },
  destructive: { l: 0.704, c: 0.191, h: 22.216 },
  border: { l: 0.95, c: 0.02, h: 280 },
  input: { l: 0.95, c: 0.02, h: 280 },
  ring: { l: 0.62, c: 0.14, h: 288 },
  chart1: { l: 0.68, c: 0.18, h: 295 },
  chart2: { l: 0.66, c: 0.15, h: 260 },
  chart3: { l: 0.7, c: 0.11, h: 220 },
  chart4: { l: 0.7, c: 0.1, h: 190 },
  chart5: { l: 0.7, c: 0.12, h: 165 },
} as const;

const lightAlpha: Partial<Record<keyof typeof lightSources, number>> = {};
const darkAlpha: Partial<Record<keyof typeof darkSources, number>> = {
  border: 0.12,
  input: 0.16,
};

describe("palette — ค่า hex ตรงกับ oklch ต้นทางใน web app/globals.css (AC1.1)", () => {
  it("light palette แปลงจาก :root ครบทุก token", () => {
    for (const [name, source] of Object.entries(lightSources)) {
      const alpha = lightAlpha[name as keyof typeof lightSources];
      const expected =
        alpha !== undefined ? oklchToRgba({ ...source, alpha }) : oklchToHex(source);
      expect(auroraLight[name as keyof typeof auroraLight], name).toBe(expected);
    }
  });

  it("dark palette แปลงจาก .dark ครบทุก token", () => {
    for (const [name, source] of Object.entries(darkSources)) {
      const alpha = darkAlpha[name as keyof typeof darkSources];
      const expected =
        alpha !== undefined ? oklchToRgba({ ...source, alpha }) : oklchToHex(source);
      expect(auroraDark[name as keyof typeof auroraDark], name).toBe(expected);
    }
  });

  it("aurora gradient 135° มี 4 stops ตาม .aurora-surface", () => {
    expect(auroraGradientLight.colors).toEqual([
      oklchToHex({ l: 0.52, c: 0.18, h: 300 }),
      oklchToHex({ l: 0.5, c: 0.17, h: 262 }),
      oklchToHex({ l: 0.55, c: 0.13, h: 215 }),
      oklchToHex({ l: 0.6, c: 0.14, h: 172 }),
    ]);
    expect(auroraGradientDark.colors).toEqual([
      oklchToHex({ l: 0.42, c: 0.16, h: 300 }),
      oklchToHex({ l: 0.4, c: 0.15, h: 262 }),
      oklchToHex({ l: 0.45, c: 0.11, h: 215 }),
      oklchToHex({ l: 0.5, c: 0.12, h: 172 }),
    ]);
    expect(auroraGradientLight.locations).toEqual([0, 0.42, 0.68, 1]);
    expect(auroraGradientDark.locations).toEqual([0, 0.42, 0.68, 1]);
  });

  it("สีเชิงความหมาย: รายรับเขียว / รายจ่ายแดง-ส้ม (AC1.5)", () => {
    expect(auroraLight.income).toBe(oklchToHex(lightSources.income));
    expect(auroraLight.expense).toBe(oklchToHex(lightSources.expense));
    expect(auroraDark.income).toBe(oklchToHex(darkSources.income));
    expect(auroraDark.expense).toBe(oklchToHex(darkSources.expense));
  });

  it("ตัวอักษรบน aurora-surface ตรงค่าเว็บ", () => {
    expect(auroraSurfaceText.text).toBe(oklchToHex({ l: 0.98, c: 0.01, h: 200 }));
    expect(auroraSurfaceText.textMuted).toBe(
      oklchToRgba({ l: 0.96, c: 0.02, h: 200, alpha: 0.72 }),
    );
  });
});

describe("oklchToHex — สูตรมาตรฐาน oklch→oklab→linear-sRGB→sRGB", () => {
  it("สีเทากลาง C=0 คือการ์ด gray ramp ตรงช่วง", () => {
    const { r, g, b } = (() => {
      const hex = oklchToHex({ l: 0.5, c: 0, h: 0 });
      return { r: parseInt(hex.slice(1, 3), 16), g: parseInt(hex.slice(3, 5), 16), b: parseInt(hex.slice(5, 7), 16) };
    })();
    expect(r).toBe(g);
    expect(g).toBe(b);
    expect(r).toBeGreaterThan(80);
    expect(r).toBeLessThan(140);
  });

  it("L=1, C=0 → ขาว, L=0 → ดำ", () => {
    expect(oklchToHex({ l: 1, c: 0, h: 0 })).toBe("#FFFFFF");
    expect(oklchToHex({ l: 0, c: 0, h: 0 })).toBe("#000000");
  });
});
