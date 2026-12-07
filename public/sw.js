// Service worker for the Happenings sites.
//
// Pages are network first: online visitors always get the latest build, so new
// events show up as soon as they are deployed. The last copy of each page is kept
// only for when there is no connection. Hashed build files and fonts never change,
// so they come from the cache. Nothing from other sites is touched (Umami, posters,
// Google, WhatsApp).
//
// When you change this file, bump VERSION so old caches are cleared.
// Emergency switch-off: see "Service worker" in AGENTS.md.

const VERSION = 'v1';
const PAGES = `pages-${VERSION}`;
const ASSETS = `assets-${VERSION}`;
const OFFLINE_URL = '/offline/';
const MAX_PAGES = 60;

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const pages = await caches.open(PAGES);
      const response = await fetch(OFFLINE_URL, { cache: 'reload' });
      if (response.ok) {
        await pages.put(OFFLINE_URL, response.clone());
        // Also keep the styles the offline page needs.
        const html = await response.text();
        const files = [...html.matchAll(/(?:href|src)="(\/_astro\/[^"]+)"/g)].map((m) => m[1]);
        const assets = await caches.open(ASSETS);
        await Promise.all(files.map((file) => assets.add(file).catch(() => {})));
      }
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keep = [PAGES, ASSETS];
      const names = await caches.keys();
      await Promise.all(names.filter((name) => !keep.includes(name)).map((name) => caches.delete(name)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(event));
    return;
  }
  if (url.pathname.startsWith('/_astro/') || url.pathname.startsWith('/fonts/')) {
    event.respondWith(cacheFirst(request));
  }
});

async function networkFirst(event) {
  const request = event.request;
  try {
    const response = await fetch(request);
    if (response.ok && response.type === 'basic') {
      const copy = response.clone();
      event.waitUntil(
        caches
          .open(PAGES)
          .then((cache) => cache.put(request, copy))
          .then(trimPages)
          .catch(() => {}),
      );
    }
    return response;
  } catch (error) {
    const cache = await caches.open(PAGES);
    return (
      (await cache.match(request, { ignoreSearch: true })) ||
      (await cache.match(OFFLINE_URL)) ||
      Response.error()
    );
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(ASSETS);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone()).catch(() => {});
  return response;
}

async function trimPages() {
  const cache = await caches.open(PAGES);
  const keys = await cache.keys();
  const extra = keys.filter((key) => new URL(key.url).pathname !== OFFLINE_URL).slice(0, -MAX_PAGES);
  await Promise.all(extra.map((key) => cache.delete(key)));
}
