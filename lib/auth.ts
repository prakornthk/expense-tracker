export const SESSION_COOKIE = "expense_session";
export const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 วัน

const encoder = new TextEncoder();

function password(): string {
  const pw = process.env.AUTH_PASSWORD;
  if (!pw) throw new Error("AUTH_PASSWORD is not set");
  return pw;
}

function secret(): string {
  const s = process.env.AUTH_SECRET;
  if (!s) throw new Error("AUTH_SECRET is not set");
  return s;
}

async function hmacKey(): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

async function sign(payload: string): Promise<string> {
  const signature = await crypto.subtle.sign(
    "HMAC",
    await hmacKey(),
    encoder.encode(payload)
  );
  return bufferToHex(new Uint8Array(signature));
}

function bufferToHex(buffer: Uint8Array): string {
  return Array.from(buffer)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** เทียบ byte แบบ timing-safe — ใช้ร่วมทั้ง signature และรหัสผ่าน */
function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

/** token รูปแบบ `<expiresAtMs>.<hmac>` — HMAC-SHA256 ด้วย AUTH_SECRET */
export async function createSessionToken(now: Date = new Date()): Promise<string> {
  const expiresAt = now.getTime() + SESSION_TTL_SECONDS * 1000;
  const payload = String(expiresAt);
  return `${payload}.${await sign(payload)}`;
}

export async function verifySessionToken(
  token: string | undefined | null,
  now: Date = new Date()
): Promise<boolean> {
  if (!token) return false;
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return false;
  const payload = token.slice(0, dot);
  const signature = token.slice(dot + 1);
  const expected = await sign(payload);
  const a = hexToBytes(signature);
  const b = hexToBytes(expected);
  if (!a || !b || !timingSafeEqual(a, b)) return false;
  const expiresAt = Number(payload);
  return Number.isFinite(expiresAt) && expiresAt > now.getTime();
}

function hexToBytes(hex: string): Uint8Array | null {
  if (!/^[0-9a-f]+$/i.test(hex) || hex.length % 2 !== 0) return null;
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

/** เทียบรหัสผ่านแบบ timing-safe */
export async function checkPassword(input: string): Promise<boolean> {
  const digest = (s: string) =>
    crypto.subtle.digest("SHA-256", encoder.encode(s));
  const a = new Uint8Array(await digest(input));
  const b = new Uint8Array(await digest(password()));
  return timingSafeEqual(a, b);
}

export const SESSION_MAX_AGE = SESSION_TTL_SECONDS;
