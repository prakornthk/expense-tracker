/**
 * API client เชื่อม backend เดิม (Next.js + SQLite บน NiSK) — ไม่แก้ backend
 *
 * ยืนยันตัวตนผ่าน session cookie (`expense_session`) จาก `POST /api/auth/login`
 * เก็บ token ใน SecureStore ฝั่ง native — อยู่รอดปิดเปิดแอป/รีสตาร์ทเครื่อง
 * 401/403 ทุกกรณี → ล้าง session (ฝั่ง UI กลับจอล็อกอิน)
 */

import * as SecureStore from "expo-secure-store";

const API_BASE = process.env.EXPO_PUBLIC_API_BASE_URL ?? "https://money.quantumatr.com";
const SESSION_COOKIE_NAME = "expense_session";
const STORAGE_KEY = "expense_session_cookie";

export type TransactionType = "income" | "expense";

export interface QuickEntryResult {
  id: number;
  /** หน่วยสตางค์ (1/100 THB) */
  amount: number;
  type: TransactionType;
  category_id: number | null;
  category_name: string | null;
  date: string;
  note: string | null;
}

/** ตรง TransactionWithCategory ของเว็บ (lib/types.ts) — GET /api/transactions คืนรูปแบบนี้ */
export interface TransactionWithCategory {
  id: number;
  amount: number;
  type: TransactionType;
  category_id: number | null;
  category_name: string | null;
  date: string;
  note: string | null;
  client_id: string | null;
  created_at: string;
  updated_at: string;
}

/** ตรง Category ของเว็บ (เฉพาะฟิลด์ที่แอปใช้) */
export interface Category {
  id: number;
  name: string;
}

/** body ของ PATCH /api/transactions/[id] — ตรง flow แก้รายการของเว็บทุกฟิลด์ */
export interface TransactionUpdateInput {
  /** หน่วยสตางค์ */
  amount: number;
  type: TransactionType;
  category_id: number | null;
  date: string;
  note: string | null;
}

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

let cachedCookie: string | null = null;
let cookieLoaded = false;

async function getSessionCookie(): Promise<string | null> {
  if (cookieLoaded) return cachedCookie;
  try {
    cachedCookie = await SecureStore.getItemAsync(STORAGE_KEY);
  } catch {
    cachedCookie = null;
  }
  cookieLoaded = true;
  return cachedCookie;
}

async function setSessionCookie(value: string | null): Promise<void> {
  cachedCookie = value;
  cookieLoaded = true;
  if (value === null) {
    await SecureStore.deleteItemAsync(STORAGE_KEY).catch(() => {});
  } else {
    await SecureStore.setItemAsync(STORAGE_KEY, value);
  }
}

/** ดึงค่า `expense_session` จาก Set-Cookie ของ response login */
function extractSessionCookie(headers: Headers): string | null {
  const lines =
    typeof headers.getSetCookie === "function"
      ? headers.getSetCookie()
      : [headers.get("set-cookie") ?? ""];
  for (const line of lines) {
    for (const part of line.split(";")) {
      const eq = part.indexOf("=");
      if (eq === -1) continue;
      if (part.slice(0, eq).trim() === SESSION_COOKIE_NAME) {
        return part.slice(eq + 1).trim();
      }
    }
  }
  return null;
}

async function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  const cookie = await getSessionCookie();
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(cookie ? { Cookie: `${SESSION_COOKIE_NAME}=${cookie}` } : {}),
      ...init?.headers,
    },
  });
  if (response.status === 401 || response.status === 403) {
    await setSessionCookie(null);
    throw new ApiError(response.status, "หมดเวลาเข้าสู่ระบบ — กรุณาล็อกอินใหม่");
  }
  return response;
}

export async function isLoggedIn(): Promise<boolean> {
  return (await getSessionCookie()) !== null;
}

export async function login(password: string): Promise<void> {
  const response = await fetch(`${API_BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password }),
  });
  const data = (await response.json().catch(() => null)) as { error?: string } | null;
  if (!response.ok) {
    throw new ApiError(response.status, data?.error ?? "ล็อกอินไม่สำเร็จ");
  }
  const cookie = extractSessionCookie(response.headers);
  if (!cookie) throw new ApiError(response.status, "ไม่พบ session จากเซิร์ฟเวอร์");
  await setSessionCookie(cookie);
}

export async function logout(): Promise<void> {
  await apiFetch("/api/auth/logout", { method: "POST" }).catch(() => {});
  await setSessionCookie(null);
}

/** idempotency key แบบเดียวกับเว็บ (lib/offline-queue.ts) — server ใช้กันจดซ้ำ */
export function newClientId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `tx-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export async function quickEntry(
  text: string,
  type: TransactionType = "expense"
): Promise<QuickEntryResult> {
  const response = await apiFetch("/api/quick-entry", {
    method: "POST",
    body: JSON.stringify({ text, type, client_id: newClientId() }),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(
      response.status,
      (data as { error?: string } | null)?.error ?? "บันทึกไม่สำเร็จ"
    );
  }
  return data as QuickEntryResult;
}

/** GET /api/transactions — endpoint เดิมของเว็บ */
export async function listTransactions(): Promise<TransactionWithCategory[]> {
  const response = await apiFetch("/api/transactions");
  if (!response.ok) {
    throw new ApiError(response.status, "ดึงรายการไม่สำเร็จ");
  }
  return (await response.json()) as TransactionWithCategory[];
}

/** PATCH /api/transactions/[id] — payload เต็มตาม flow แก้รายการของเว็บ (server เรียนรู้ keyword ให้เอง) */
export async function updateTransaction(
  id: number,
  input: TransactionUpdateInput
): Promise<TransactionWithCategory> {
  const response = await apiFetch(`/api/transactions/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(
      response.status,
      (data as { error?: string } | null)?.error ?? "แก้ไขรายการไม่สำเร็จ"
    );
  }
  return data as TransactionWithCategory;
}

/** DELETE /api/transactions/[id] */
export async function deleteTransaction(id: number): Promise<void> {
  const response = await apiFetch(`/api/transactions/${id}`, { method: "DELETE" });
  if (!response.ok) {
    throw new ApiError(response.status, "ลบรายการไม่สำเร็จ");
  }
}

/** GET /api/categories */
export async function listCategories(): Promise<Category[]> {
  const response = await apiFetch("/api/categories");
  if (!response.ok) {
    throw new ApiError(response.status, "ดึงหมวดไม่สำเร็จ");
  }
  return (await response.json()) as Category[];
}

export function formatThb(satang: number): string {
  return new Intl.NumberFormat("th-TH", {
    style: "currency",
    currency: "THB",
  }).format(satang / 100);
}
