/**
 * oklch → sRGB (สูตรมาตรฐาน: oklch→oklab→LMS→linear-sRGB→sRGB)
 * ใช้ตรวจ palette.ts ว่าค่า hex ที่คอมมิตไว้ตรงกับค่า oklch ต้นทางใน web `app/globals.css`
 * (matrices จาก Björn Ottosson — spec เดียวกับที่ browser ใช้แปลง oklch)
 */
export interface Oklch {
  l: number;
  c: number;
  h: number;
  alpha?: number;
}

function gammaEncode(linear: number): number {
  const v = linear <= 0.0031308 ? 12.92 * linear : 1.055 * Math.pow(linear, 1 / 2.4) - 0.055;
  return Math.min(1, Math.max(0, v));
}

export function oklchToRgb({ l, c, h, alpha = 1 }: Oklch): { r: number; g: number; b: number; a: number } {
  const hRad = (h * Math.PI) / 180;
  const a = c * Math.cos(hRad);
  const b = c * Math.sin(hRad);

  const l_ = l + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = l - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = l - 0.0894841775 * a - 1.291485548 * b;

  const lCubed = l_ ** 3;
  const mCubed = m_ ** 3;
  const sCubed = s_ ** 3;

  const lr = 4.0767416621 * lCubed - 3.3077115913 * mCubed + 0.2309699292 * sCubed;
  const lg = -1.2684380046 * lCubed + 2.6097574011 * mCubed - 0.3413193965 * sCubed;
  const lb = -0.0041960863 * lCubed - 0.7034186147 * mCubed + 1.707614701 * sCubed;

  return {
    r: Math.round(gammaEncode(lr) * 255),
    g: Math.round(gammaEncode(lg) * 255),
    b: Math.round(gammaEncode(lb) * 255),
    a: alpha,
  };
}

export function oklchToHex(oklch: Oklch): string {
  const { r, g, b } = oklchToRgb(oklch);
  const ch = (v: number) => v.toString(16).padStart(2, "0").toUpperCase();
  return `#${ch(r)}${ch(g)}${ch(b)}`;
}

export function oklchToRgba(oklch: Oklch): string {
  const { r, g, b, a } = oklchToRgb(oklch);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}
