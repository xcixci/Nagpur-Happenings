import type { APIRoute } from 'astro';

const source = `const PAGE_CACHE = 'nh-pages';
const ASSET_CACHE = 'nh-assets';
const HOME_URL = '/';
const OFFLINE_URL = '/offline/';
const PAGE_LIMIT = 24;
const ASSET_LIMIT = 80;
const KEEP_PAGES = new Set([HOME_URL, OFFLINE_URL, '/offline']);

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const pages = await caches.open(PAGE_CACHE);
    await pages.add(OFFLINE_URL);
    await precacheHome(pages);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    await migrateOldCaches();
    await clearStaleCssJs();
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

function isCssOrJs(url) {
  return url.pathname.startsWith('/_astro/')
    || /\\.(?:css|js)$/.test(url.pathname);
}

function pageCacheKey(request) {
  const url = new URL(request.url);
  if (url.pathname === '/' || url.pathname === '') {
    return new Request(new URL(HOME_URL, url.origin).href);
  }
  if (url.pathname === '/offline' || url.pathname === '/offline/' || url.pathname === '/offline.html') {
    return new Request(new URL(OFFLINE_URL, url.origin).href);
  }
  return request;
}

async function precacheHome(pages) {
  try {
    const home = await fetch(HOME_URL, { cache: 'reload' });
    if (!home.ok) return;
    await pages.put(HOME_URL, home.clone());
    await cacheHtmlAssets(await home.text());
  } catch (error) {
    /* First install can race a flaky network; later visits still save the homepage. */
  }
}

async function cacheHtmlAssets(html) {
  const assets = await caches.open(ASSET_CACHE);
  const urls = new Set();
  for (const match of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const href = match[1];
    if (!href || href.startsWith('http') || href.startsWith('data:')) continue;
    const path = href.split('#')[0];
    if (path.startsWith('/_astro/') || path.startsWith('/fonts/') || path.startsWith('/icons/') || /\\.(?:css|js|woff2|svg)$/.test(path)) {
      urls.add(path);
    }
  }
  await Promise.all([...urls].map(async (path) => {
    try {
      const fresh = await fetch(path);
      if (fresh.ok) await assets.put(path, fresh);
    } catch (error) {
      /* Keep going if one asset fails. */
    }
  }));
}

async function migrateOldCaches() {
  const keys = await caches.keys();
  const pages = await caches.open(PAGE_CACHE);
  const assets = await caches.open(ASSET_CACHE);
  for (const key of keys) {
    if (key === PAGE_CACHE || key === ASSET_CACHE) continue;
    const old = await caches.open(key);
    const dest = key.endsWith('-assets') || key.includes('asset') ? assets : pages;
    for (const request of await old.keys()) {
      const cached = await old.match(request);
      if (!cached) continue;
      const target = dest === pages ? pageCacheKey(request) : request;
      if (!(await dest.match(target))) await dest.put(target, cached);
    }
    await caches.delete(key);
  }
}

async function referencedCssJs() {
  const pages = await caches.open(PAGE_CACHE);
  const keep = new Set();
  for (const request of await pages.keys()) {
    const cached = await pages.match(request);
    if (!cached) continue;
    const html = await cached.clone().text();
    for (const match of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      const href = match[1];
      if (!href) continue;
      const path = href.split('#')[0];
      if (path.startsWith('/_astro/') || /\\.(?:css|js)$/.test(path)) keep.add(path);
    }
  }
  try {
    const home = await fetch(HOME_URL, { cache: 'reload' });
    if (home.ok) {
      await pages.put(HOME_URL, home.clone());
      const html = await home.text();
      await cacheHtmlAssets(html);
      for (const match of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
        const path = (match[1] || '').split('#')[0];
        if (path.startsWith('/_astro/') || /\\.(?:css|js)$/.test(path)) keep.add(path);
      }
    }
  } catch (error) {
    /* Offline activate: keep CSS and JS that saved pages still need. */
  }
  return keep;
}

async function clearStaleCssJs() {
  const keep = await referencedCssJs();
  const assets = await caches.open(ASSET_CACHE);
  for (const request of await assets.keys()) {
    const url = new URL(request.url);
    if (!isCssOrJs(url)) continue;
    if (keep.has(url.pathname)) continue;
    await assets.delete(request);
  }
}

async function networkFirstPage(request) {
  const cache = await caches.open(PAGE_CACHE);
  const key = pageCacheKey(request);
  try {
    const fresh = await fetch(request);
    if (fresh.ok && fresh.status !== 404) {
      await cache.put(key, fresh.clone());
      await trim(cache, PAGE_LIMIT, true);
    }
    return fresh;
  } catch (error) {
    const cached = await cache.match(key) || await cache.match(request);
    if (cached) return cached;
    const path = new URL(request.url).pathname;
    if (path === '/' || path === '') {
      const home = await cache.match(HOME_URL);
      if (home) return home;
    }
    const offline = await cache.match(OFFLINE_URL) || await cache.match('/offline');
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
    await trim(cache, ASSET_LIMIT, false);
  }
  return fresh;
}

async function trim(cache, limit, pages) {
  const keys = (await cache.keys()).filter((key) => {
    if (!pages) return true;
    const path = new URL(key.url).pathname;
    return !KEEP_PAGES.has(path);
  });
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
