/**
 * Expense Tracker service worker — PWA local-first (ADR-0003, มติ 9)
 * - แอปไม่มี server: ทุกข้อมูลอยู่ใน IndexedDB เครื่อง — offline จริงทุกจอ
 * - navigations (HTML): cache-first + update เบื้องหลัง (stale-while-revalidate)
 * - static assets (_next/static, fonts, icons, wasm): cache-first
 * - ไม่มี API call ใด ๆ (มติ 4)
 */
const VERSION = "v2";
const SHELL_CACHE = `expense-shell-${VERSION}`;

// รายการ precache — โครงหน้า fix ไว้ที่นี่, ไฟล์ static ที่ hash แล้ว
// (CSS/JS/font/wasm) ฉีดโดย scripts/build-sw.mjs หลัง build (ASSETS-START..END)
const PRECACHE_URLS = [
  "/",
  "/list",
  "/edit",
  "/review",
  "/data",
  "/onboarding",
  "/manifest.webmanifest",
  // ASSETS-START
  // ASSETS-END
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      // precache ครบทั้ง shell + static assets ตั้งแต่ install — เปิดครั้งแรก
      // (SW ยังไม่คุมหน้า) ก็มีทุกอย่างในแคชสำหรับรอบ offline แรก
      await Promise.allSettled(
        PRECACHE_URLS.map((url) =>
          cache.add(new Request(url, { cache: "reload" }))
        )
      );
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((n) => n.startsWith("expense-") && !n.endsWith(VERSION))
          .map((n) => caches.delete(n))
      );
      await self.clients.claim();
    })()
  );
});

function isStaticAsset(url) {
  return (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    /\.(?:css|js|woff2?|png|svg|jpg|jpeg|webp|ico|wasm)$/.test(url.pathname)
  );
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) {
    // update เบื้องหลัง — รอบเปิดหน้าใช้แคชเดิม
    fetch(request)
      .then((response) => {
        if (response.ok) cache.put(request, response.clone());
      })
      .catch(() => undefined);
    return cached;
  }
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch {
    const shell = await caches.match("/");
    if (shell) return shell;
    throw new Error("ออฟไลน์และยังไม่มีหน้าในแคช");
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // static: cache-first
  if (isStaticAsset(url)) {
    event.respondWith(cacheFirst(request, SHELL_CACHE));
    return;
  }

  // navigation: cache-first + update เบื้องหลัง — เปิดจาก Home Screen ตอนออฟไลน์ได้ทุกจอ
  if (request.mode === "navigate") {
    event.respondWith(staleWhileRevalidate(request, SHELL_CACHE));
  }
});
