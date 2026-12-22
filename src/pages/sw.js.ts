import type { APIRoute } from 'astro';

const version = `nh-${Date.now()}`;

const source = `const VERSION = ${JSON.stringify(version)};
const PAGE_CACHE = VERSION + '-pages';
const ASSET_CACHE = VERSION + '-assets';
const OFFLINE_URL = '/offline';
const PAGE_LIMIT = 24;
const ASSET_LIMIT = 60;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(PAGE_CACHE);
    await cache.add(OFFLINE_URL);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key !== PAGE_CACHE && key !== ASSET_CACHE).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.hostname === 'cloud.umami.is' || url.pathname === '/sw.js') return;

  if (request.mode === 'navigate' || (request.headers.get('accept') || '').includes('text/html')) {
    event.respondWith(networkFirstPage(request));
    return;
  }

  if (isAsset(url)) {
    event.respondWith(cacheFirstAsset(request));
  }
});

function isAsset(url) {
  return url.pathname.startsWith('/_astro/')
    || url.pathname.startsWith('/fonts/')
    || url.pathname.startsWith('/icons/')
    || /\\.(?:css|js|woff2|svg)$/.test(url.pathname);
}

async function networkFirstPage(request) {
  const cache = await caches.open(PAGE_CACHE);
  try {
    const fresh = await fetch(request);
    if (fresh.ok && fresh.status !== 404) {
      await cache.put(request, fresh.clone());
      await trim(cache, PAGE_LIMIT);
    }
    return fresh;
  } catch (error) {
    const cached = await cache.match(request);
    if (cached) return cached;
    const offline = await cache.match(OFFLINE_URL);
    if (offline) return offline;
    throw error;
  }
}

async function cacheFirstAsset(request) {
  const cache = await caches.open(ASSET_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const fresh = await fetch(request);
  if (fresh.ok) {
    await cache.put(request, fresh.clone());
    await trim(cache, ASSET_LIMIT);
  }
  return fresh;
}

async function trim(cache, limit) {
  const keys = (await cache.keys()).filter((key) => new URL(key.url).pathname !== OFFLINE_URL);
  const extra = keys.length - limit;
  if (extra <= 0) return;
  await Promise.all(keys.slice(0, extra).map((key) => cache.delete(key)));
}
`;

export const GET: APIRoute = () =>
  new Response(source, {
    headers: {
      'Content-Type': 'text/javascript; charset=utf-8',
      'Cache-Control': 'no-cache',
    },
  });
