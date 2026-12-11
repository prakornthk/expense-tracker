/**
 * Export รูปรายงาน EV (มติ 5, AC: canvas render ธีมแอป → Web Share API + download fallback)
 * - การ์ดต่อ session + สรุปรายเดือน — PNG จาก canvas 2D
 * - ภาษาไทยบน canvas ต้องถูกต้อง — ใช้ฟอนต์ IBM Plex Sans Thai ที่ bundle อยู่
 *   (family อ่านจาก CSS variable --font-sans ที่ next/font สร้าง ไม่ hardcode)
 */

import { formatBaht } from "@/lib/amount";
import { monthLabel } from "@/lib/datetime";
import { dateLabelTh } from "@/lib/ev-format";
import type { EvDayGroup, EvMonthlySummary } from "@/lib/ev";
import type { EvSessionRow } from "@/lib/idb";

interface ThemeColors {
  bg: string;
  card: string;
  fg: string;
  muted: string;
  accent: string;
  accentSoft: string;
  border: string;
}

/** ตรง token ใน globals.css — canvas อ่าน computed style ไม่ได้ทุกสี จึง mirror ไว้ตรงค่า */
const THEMES: Record<"light" | "dark", ThemeColors> = {
  light: {
    bg: "#f5f6f5",
    card: "#ffffff",
    fg: "#111827",
    muted: "#6b7280",
    accent: "#047857",
    accentSoft: "#d1fae5",
    border: "#e5e7eb",
  },
  dark: {
    bg: "#09090b",
    card: "#18181b",
    fg: "#f4f4f5",
    muted: "#a1a1aa",
    accent: "#34d399",
    accentSoft: "rgba(52, 211, 153, 0.14)",
    border: "#27272a",
  },
};

function currentTheme(): ThemeColors {
  if (typeof document !== "undefined" && document.documentElement.classList.contains("dark")) {
    return THEMES.dark;
  }
  return THEMES.light;
}

async function fontSpec(weight: number, px: number): Promise<string> {
  let family = '"IBM Plex Sans Thai"';
  if (typeof document !== "undefined") {
    const cssVar = getComputedStyle(document.documentElement)
      .getPropertyValue("--font-sans")
      .trim();
    if (cssVar) family = cssVar;
  }
  const spec = `${weight} ${px}px ${family}`;
  try {
    await document.fonts.load(spec, "ก ข ค ฿");
  } catch {
    // โหลดไม่สำเร็จ — ยังใช้ spec เดิม (ฟอนต์อยู่ในหน้าอยู่แล้วเมื่อเปิดจอ EV)
  }
  return spec;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function createCanvas(w: number, h: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas ไม่พร้อมใช้งาน");
  return { canvas, ctx };
}

async function toBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("สร้างไฟล์รูปไม่สำเร็จ"));
    }, "image/png");
  });
}

/* ---------- การ์ดต่อ session ---------- */

/** การ์ด PNG 1000×1250 — ยอดบาทใหญ่กลางการ์ด ตามสัดส่วน hero ของแอป */
export async function renderEvSessionCard(session: EvSessionRow): Promise<Blob> {
  const t = currentTheme();
  const W = 1000;
  const H = 1250;
  const { canvas, ctx } = createCanvas(W, H);

  ctx.fillStyle = t.bg;
  ctx.fillRect(0, 0, W, H);

  const M = 48;
  ctx.fillStyle = t.card;
  roundRect(ctx, M, M, W - M * 2, H - M * 2, 48);
  ctx.fill();
  ctx.strokeStyle = t.border;
  ctx.lineWidth = 2;
  roundRect(ctx, M, M, W - M * 2, H - M * 2, 48);
  ctx.stroke();

  // header — ป้าย EV + วันที่เติมไฟ
  const chipFont = await fontSpec(600, 34);
  ctx.fillStyle = t.accentSoft;
  roundRect(ctx, M + 56, M + 56, 120, 64, 32);
  ctx.fill();
  ctx.fillStyle = t.accent;
  ctx.font = chipFont;
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.fillText("EV", M + 56 + 60, M + 56 + 33);

  ctx.font = await fontSpec(400, 34);
  ctx.fillStyle = t.muted;
  ctx.textAlign = "right";
  ctx.fillText(dateLabelTh(session.charge_date), W - M - 56, M + 56 + 33);

  // ยอดบาท (hero)
  ctx.textAlign = "center";
  ctx.font = await fontSpec(400, 34);
  ctx.fillStyle = t.muted;
  ctx.fillText("ค่าเติมไฟ", W / 2, M + 240);

  ctx.font = await fontSpec(600, 128);
  ctx.fillStyle = t.fg;
  ctx.fillText(`฿${formatBaht(session.cost_baht, { decimals: true })}`, W / 2, M + 360);

  // ตารางรายละเอียด
  const rows: { label: string; value: string }[] = [
    { label: "ระยะทาง", value: `${formatBaht(session.km)} กม.` },
    { label: "ประสิทธิภาพ", value: `${formatBaht(session.wh_per_km)} Wh/km` },
    { label: "ราคาไฟต่อหน่วย", value: `฿${formatBaht(session.price_per_unit)}` },
    { label: "พลังงานที่ใช้", value: `${formatBaht(session.kwh, { decimals: true })} kWh` },
  ];
  let y = M + 510;
  for (const row of rows) {
    ctx.font = await fontSpec(400, 36);
    ctx.fillStyle = t.muted;
    ctx.textAlign = "left";
    ctx.fillText(row.label, M + 72, y);
    ctx.font = await fontSpec(600, 36);
    ctx.fillStyle = t.fg;
    ctx.textAlign = "right";
    ctx.fillText(row.value, W - M - 72, y);
    y += 108;
  }

  // footer
  ctx.font = await fontSpec(400, 30);
  ctx.fillStyle = t.muted;
  ctx.textAlign = "center";
  ctx.fillText("Expense Tracker — บันทึกค่าเติมไฟ EV", W / 2, H - M - 72);

  return toBlob(canvas);
}

/* ---------- สรุปรายเดือน ---------- */

const MAX_DAY_ROWS = 12;

/** รายงาน PNG สรุป 4 ช่อง + รายวัน (จัดกลุ่มตามวันที่เติมไฟ) — สูง dynamic ตามจำนวนวัน */
export async function renderEvMonthlyReport(
  summary: EvMonthlySummary,
  dayGroups: EvDayGroup[]
): Promise<Blob> {
  const t = currentTheme();
  const W = 1000;
  const extra = Math.max(0, dayGroups.length - MAX_DAY_ROWS);
  const visible = dayGroups.slice(0, MAX_DAY_ROWS);

  // ความสูง canvas ไล่จาก flow เนื้อหาจริง — ค่าคงที่เดิม (620 + n*96 + 60/120) ต่ำกว่า
  // ตำแหน่งวาดจริง ~108px ทำให้ footer watermark ทับหัวตารางรายวันตอนเนื้อหาสั้น
  // และแถวสุดท้าย/โน้ต "อีก N วัน" ล้นขอบล่างถูกตัด
  const M = 48;
  const boxH = 168;
  const dailyTop = M + 220 + boxH * 2 + 28 + 96;
  const rowsEnd = dailyTop + visible.length * 96;
  const lastContentBaseline = visible.length
    ? Math.max(dailyTop + (visible.length - 1) * 96 + 52, extra > 0 ? rowsEnd + 36 : 0)
    : dailyTop + 24;
  const H = lastContentBaseline + 72 + M + 44;
  const { canvas, ctx } = createCanvas(W, H);

  ctx.fillStyle = t.bg;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = t.card;
  roundRect(ctx, M, M, W - M * 2, H - M * 2, 48);
  ctx.fill();
  ctx.strokeStyle = t.border;
  ctx.lineWidth = 2;
  roundRect(ctx, M, M, W - M * 2, H - M * 2, 48);
  ctx.stroke();

  // header
  ctx.textAlign = "center";
  ctx.font = await fontSpec(400, 34);
  ctx.fillStyle = t.muted;
  ctx.fillText("สรุปค่าเติมไฟ EV", W / 2, M + 84);
  ctx.font = await fontSpec(600, 56);
  ctx.fillStyle = t.fg;
  ctx.fillText(monthLabel(summary.month), W / 2, M + 152);

  // 4 ช่องสถิติ
  const stats: { label: string; value: string }[] = [
    { label: "จำนวนครั้ง", value: `${summary.count}` },
    { label: "ระยะทางรวม", value: `${formatBaht(summary.totalKm)} กม.` },
    { label: "พลังงานรวม", value: `${formatBaht(summary.totalKwh, { decimals: true })} kWh` },
    { label: "ค่าไฟรวม", value: `฿${formatBaht(summary.totalBaht, { decimals: true })}` },
  ];
  const boxW = (W - M * 2 - 72 - 36) / 2;
  for (let i = 0; i < stats.length; i += 1) {
    const x = M + 56 + (i % 2) * (boxW + 36);
    const y = M + 220 + Math.floor(i / 2) * (boxH + 28);
    ctx.fillStyle = t.accentSoft;
    roundRect(ctx, x, y, boxW, boxH, 32);
    ctx.fill();
    ctx.textAlign = "left";
    ctx.font = await fontSpec(400, 30);
    ctx.fillStyle = t.muted;
    ctx.fillText(stats[i].label, x + 36, y + 52);
    ctx.font = await fontSpec(600, 44);
    ctx.fillStyle = t.accent;
    ctx.fillText(stats[i].value, x + 36, y + 116);
  }

  // รายวัน (วันที่เติมไฟ)
  let y = dailyTop;
  ctx.textAlign = "left";
  ctx.font = await fontSpec(600, 34);
  ctx.fillStyle = t.fg;
  ctx.fillText("รายวัน", M + 56, y - 36);

  if (visible.length === 0) {
    ctx.font = await fontSpec(400, 32);
    ctx.fillStyle = t.muted;
    ctx.textAlign = "center";
    ctx.fillText("ไม่มีการเติมไฟในเดือนนี้", W / 2, y + 24);
  } else {
    ctx.font = await fontSpec(400, 30);
    ctx.fillStyle = t.muted;
    ctx.textAlign = "right";
    ctx.fillText("กม.", W - M - 340, y - 36);
    ctx.fillText("kWh", W - M - 190, y - 36);
    ctx.fillText("บาท", W - M - 56, y - 36);
    for (const group of visible) {
      ctx.strokeStyle = t.border;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(M + 56, y + 4);
      ctx.lineTo(W - M - 56, y + 4);
      ctx.stroke();
      ctx.textAlign = "left";
      ctx.font = await fontSpec(400, 32);
      ctx.fillStyle = t.fg;
      ctx.fillText(dateLabelTh(group.date), M + 56, y + 52);
      ctx.font = await fontSpec(400, 32);
      ctx.fillStyle = t.muted;
      ctx.textAlign = "right";
      ctx.fillText(formatBaht(group.km), W - M - 340, y + 52);
      ctx.fillText(formatBaht(group.kwh, { decimals: true }), W - M - 190, y + 52);
      ctx.fillStyle = t.fg;
      ctx.font = await fontSpec(600, 32);
      ctx.fillText(`฿${formatBaht(group.baht, { decimals: true })}`, W - M - 56, y + 52);
      y += 96;
    }
    if (extra > 0) {
      ctx.textAlign = "center";
      ctx.font = await fontSpec(400, 28);
      ctx.fillStyle = t.muted;
      ctx.fillText(`อีก ${extra} วันในเดือนนี้`, W / 2, y + 36);
    }
  }

  ctx.textAlign = "center";
  ctx.font = await fontSpec(400, 28);
  ctx.fillStyle = t.muted;
  ctx.fillText("Expense Tracker — สรุปค่าเติมไฟ EV", W / 2, H - M - 44);

  return toBlob(canvas);
}

/* ---------- share sheet + download (มติ 5) ---------- */

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export type ShareResult = "shared" | "downloaded" | "cancelled";

/** Web Share API ก่อน (iOS share sheet ไฟล์) — ไม่รองรับ/ล้มเหลว → ดาวน์โหลด */
export async function shareOrDownloadPng(
  blob: Blob,
  filename: string
): Promise<ShareResult> {
  const file = new File([blob], filename, { type: "image/png" });
  const nav = navigator as Navigator & {
    canShare?: (data: ShareData) => boolean;
  };
  if (typeof nav.share === "function" && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: filename });
      return "shared";
    } catch (error) {
      // ผู้ใช้ปิด share sheet เอง — ไม่ fallback ดาวน์โหลด (ไม่ใช่ความผิดพลาด)
      if (error instanceof DOMException && error.name === "AbortError") {
        return "cancelled";
      }
    }
  }
  downloadBlob(blob, filename);
  return "downloaded";
}
