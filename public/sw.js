/**
 * Expense Tracker service worker — offline READ-only (ATLA-600)
 * - app shell (_next/static, icons, fonts): cache-first
 * - navigations (HTML หน้า dashboard/รายการ): network-first → ตกหล่นไป cache เมื่อออฟไลน์
 * - API GET: network-first → cache เมื่อออฟไลน์
 * - ไม่มี offline write/sync: POST/PUT/DELETE ผ่านตรง (จะ fail เองตอนออฟไลน์)
 */
const VERSION = "v1";
const SHELL_CACHE = `expense-shell-${VERSION}`;
const DATA_CACHE = `expense-data-${VERSION}`;

self.addEventListener("install", () => {
  self.skipWaiting();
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
    /\.(?:css|js|woff2?|png|svg|jpg|jpeg|webp|ico)$/.test(url.pathname)
  );
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // ไม่แคชหน้า preview และ auth
  if (url.pathname.startsWith("/api/auth/")) return;

  // 1) static: cache-first
  if (isStaticAsset(url)) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (response.ok) {
              const clone = response.clone();
              caches.open(SHELL_CACHE).then((c) => c.put(request, clone));
            }
            return response;
          })
      )
    );
    return;
  }

  // 2) navigation (HTML): network-first, offline → cache เห็น dashboard/รายการล่าสุด
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(SHELL_CACHE).then((c) => c.put(request, clone));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          const shell = await caches.match("/");
          if (shell) return shell;
          return new Response(
            "<!doctype html><html lang=\"th\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>ออฟไลน์</title><body style=\"font-family:sans-serif;display:grid;place-items:center;min-height:100dvh;margin:0;background:#14121f;color:#f1eefc\"><p>ยังไม่มีหน้าที่เปิดไว้ในเครื่อง — เชื่อมเน็ตแล้วเปิดใหม่อีกครั้ง</p></body></html>",
            { headers: { "Content-Type": "text/html; charset=utf-8" } }
          );
        })
    );
    return;
  }

  // 3) API GET: network-first → cache fallback (อ่านอย่างเดียว)
  if (url.pathname.startsWith("/api/")) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(DATA_CACHE).then((c) => c.put(request, clone));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          return new Response(JSON.stringify({ error: "ออฟไลน์ — อ่านอย่างเดียว" }), {
            status: 503,
            headers: { "Content-Type": "application/json" },
          });
        })
    );
  }
});
