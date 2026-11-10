/**
 * Aurora palette ของ mobile — แปลงตรงจาก web `app/globals.css` (`:root` + `.dark`)
 * ห้ามแก้ค่า oklch ต้นทางหรือจานสีด้วยมือ (มติเจ้าขอล็อก ATLA-620 มติ 1 — ไม่มีรอบเลือกพาเลตต์)
 * ค่า hex ต้องตรงกับ oklchToHex(source) — ตรวจด้วย palette.test.ts
 */
import { oklchToHex, oklchToRgba, type Oklch } from "./oklch";

interface TokenSource {
  source: Oklch;
  alpha?: number;
}

function resolve<T extends Record<keyof AuroraPalette, TokenSource>>(
  tokens: T,
): AuroraPalette {
  const out = {} as Record<keyof AuroraPalette, string>;
  for (const name of Object.keys(tokens) as (keyof AuroraPalette)[]) {
    const { source, alpha } = tokens[name];
    out[name] = alpha !== undefined ? oklchToRgba({ ...source, alpha }) : oklchToHex(source);
  }
  return out;
}

const lightSources = {
  income: { source: { l: 0.55, c: 0.15, h: 168 } },
  expense: { source: { l: 0.52, c: 0.16, h: 30 } },
  background: { source: { l: 0.98, c: 0.01, h: 280 } },
  foreground: { source: { l: 0.2, c: 0.03, h: 285 } },
  card: { source: { l: 0.995, c: 0.004, h: 280 } },
  cardForeground: { source: { l: 0.2, c: 0.03, h: 285 } },
  popover: { source: { l: 0.995, c: 0.004, h: 280 } },
  popoverForeground: { source: { l: 0.2, c: 0.03, h: 285 } },
  primary: { source: { l: 0.54, c: 0.2, h: 290 } },
  primaryForeground: { source: { l: 0.985, c: 0.005, h: 290 } },
  secondary: { source: { l: 0.945, c: 0.02, h: 275 } },
  secondaryForeground: { source: { l: 0.3, c: 0.05, h: 280 } },
  muted: { source: { l: 0.95, c: 0.015, h: 275 } },
  mutedForeground: { source: { l: 0.5, c: 0.03, h: 282 } },
  accent: { source: { l: 0.93, c: 0.03, h: 275 } },
  accentForeground: { source: { l: 0.3, c: 0.07, h: 280 } },
  destructive: { source: { l: 0.577, c: 0.245, h: 27.325 } },
  border: { source: { l: 0.9, c: 0.015, h: 278 } },
  input: { source: { l: 0.9, c: 0.015, h: 278 } },
  ring: { source: { l: 0.6, c: 0.16, h: 285 } },
  chart1: { source: { l: 0.55, c: 0.2, h: 295 } },
  chart2: { source: { l: 0.55, c: 0.17, h: 260 } },
  chart3: { source: { l: 0.6, c: 0.12, h: 220 } },
  chart4: { source: { l: 0.62, c: 0.11, h: 190 } },
  chart5: { source: { l: 0.62, c: 0.13, h: 165 } },
} satisfies Record<string, TokenSource>;

const darkSources = {
  income: { source: { l: 0.68, c: 0.15, h: 168 } },
  expense: { source: { l: 0.64, c: 0.15, h: 28 } },
  background: { source: { l: 0.16, c: 0.03, h: 282 } },
  foreground: { source: { l: 0.95, c: 0.015, h: 280 } },
  card: { source: { l: 0.21, c: 0.035, h: 282 } },
  cardForeground: { source: { l: 0.95, c: 0.015, h: 280 } },
  popover: { source: { l: 0.21, c: 0.035, h: 282 } },
  popoverForeground: { source: { l: 0.95, c: 0.015, h: 280 } },
  primary: { source: { l: 0.7, c: 0.16, h: 290 } },
  primaryForeground: { source: { l: 0.17, c: 0.04, h: 285 } },
  secondary: { source: { l: 0.27, c: 0.04, h: 280 } },
  secondaryForeground: { source: { l: 0.92, c: 0.02, h: 278 } },
  muted: { source: { l: 0.26, c: 0.035, h: 280 } },
  mutedForeground: { source: { l: 0.7, c: 0.03, h: 282 } },
  accent: { source: { l: 0.3, c: 0.05, h: 280 } },
  accentForeground: { source: { l: 0.93, c: 0.02, h: 278 } },
  destructive: { source: { l: 0.704, c: 0.191, h: 22.216 } },
  border: { source: { l: 0.95, c: 0.02, h: 280 }, alpha: 0.12 },
  input: { source: { l: 0.95, c: 0.02, h: 280 }, alpha: 0.16 },
  ring: { source: { l: 0.62, c: 0.14, h: 288 } },
  chart1: { source: { l: 0.68, c: 0.18, h: 295 } },
  chart2: { source: { l: 0.66, c: 0.15, h: 260 } },
  chart3: { source: { l: 0.7, c: 0.11, h: 220 } },
  chart4: { source: { l: 0.7, c: 0.1, h: 190 } },
  chart5: { source: { l: 0.7, c: 0.12, h: 165 } },
} satisfies Record<string, TokenSource>;

export type AuroraMode = "light" | "dark";

export interface AuroraPalette {
  income: string;
  expense: string;
  background: string;
  foreground: string;
  card: string;
  cardForeground: string;
  popover: string;
  popoverForeground: string;
  primary: string;
  primaryForeground: string;
  secondary: string;
  secondaryForeground: string;
  muted: string;
  mutedForeground: string;
  accent: string;
  accentForeground: string;
  destructive: string;
  border: string;
  input: string;
  ring: string;
  chart1: string;
  chart2: string;
  chart3: string;
  chart4: string;
  chart5: string;
}

export const auroraLight = resolve(lightSources) as AuroraPalette;
export const auroraDark = resolve(darkSources) as AuroraPalette;

/** `.aurora-surface` — ไล่เฉด 135° (มุมบนซ้าย → ล่างขวา) 4 stops ค่าตามเว็บ */
export interface AuroraGradient {
  colors: [string, string, string, string];
  locations: [number, number, number, number];
  start: { x: number; y: number };
  end: { x: number; y: number };
}

export const auroraGradientLight: AuroraGradient = {
  colors: [
    oklchToHex({ l: 0.52, c: 0.18, h: 300 }),
    oklchToHex({ l: 0.5, c: 0.17, h: 262 }),
    oklchToHex({ l: 0.55, c: 0.13, h: 215 }),
    oklchToHex({ l: 0.6, c: 0.14, h: 172 }),
  ],
  locations: [0, 0.42, 0.68, 1],
  start: { x: 0, y: 0 },
  end: { x: 1, y: 1 },
};

export const auroraGradientDark: AuroraGradient = {
  colors: [
    oklchToHex({ l: 0.42, c: 0.16, h: 300 }),
    oklchToHex({ l: 0.4, c: 0.15, h: 262 }),
    oklchToHex({ l: 0.45, c: 0.11, h: 215 }),
    oklchToHex({ l: 0.5, c: 0.12, h: 172 }),
  ],
  locations: [0, 0.42, 0.68, 1],
  start: { x: 0, y: 0 },
  end: { x: 1, y: 1 },
};

/** สีตัวอักษรบนพื้น aurora-surface (ตายตัวทุกโหมดตามเว็บ) */
export const auroraSurfaceText = {
  text: oklchToHex({ l: 0.98, c: 0.01, h: 200 }),
  textMuted: oklchToRgba({ l: 0.96, c: 0.02, h: 200, alpha: 0.72 }),
};

export function getAuroraPalette(mode: AuroraMode): AuroraPalette {
  return mode === "dark" ? auroraDark : auroraLight;
}

export function getAuroraGradient(mode: AuroraMode) {
  return mode === "dark" ? auroraGradientDark : auroraGradientLight;
}
