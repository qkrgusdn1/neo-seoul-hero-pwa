/* Neo Seoul Hero 2D — PWA service worker
 * Strategy: network-first. Online players always receive the latest files from GitHub Pages;
 * the cache is only a fallback so the game still opens when the device is offline.
 */
const CACHE_NAME = 'nsh-pwa-v5-6-16';

const APP_SHELL = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './title_bg.jpg',
  './assets/portrait_ally.webp',
  './assets/portrait_hero.png',
  './assets/portrait_kai.webp',
  './assets/portrait_lumina.webp',
  './assets/portrait_pico.webp',
  './assets/portrait_reina.webp',
  './assets/portrait_serena.webp',
  './assets/portrait_stella.webp',
  './assets/portrait_verna.webp',
  './assets/prop_crystal.webp',
  './assets/prop_ruin.webp',
  './assets/prop_sakura.webp',
  './assets/prop_tree.webp',
  './assets/spr_ally.webp',
  './assets/spr_ally_upper_run.webp',
  './assets/spr_boss.webp',
  './assets/spr_centipede.webp',
  './assets/spr_drone.webp',
  './assets/spr_hero.webp',
  './assets/spr_hero_upper_run.webp',
  './assets/spr_mech.webp',
  './assets/tile_glacier.webp',
  './assets/tile_lava.webp',
  './assets/tile_meadow.webp',
  './assets/tile_sakura.webp',
  './assets/title_bg.webp',
  './assets/title_bg_v52.webp'
];

const SCOPE_PATH = new URL('./', self.location.href).pathname;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // Bypass the HTTP cache while filling the offline fallback cache.
    await cache.addAll(APP_SHELL.map((url) => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter((key) => key.startsWith('nsh-pwa-') && key !== CACHE_NAME)
        .map((key) => caches.delete(key))
    );
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith(SCOPE_PATH)) return;
  // Let the browser handle range requests directly.
  if (request.headers.has('range')) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);

    try {
      // Network-first: fresh copy whenever the device is online.
      const fresh = await fetch(request, request.mode === 'navigate' ? { cache: 'no-store' } : undefined);
      if (fresh && fresh.ok) {
        try {
          await cache.put(request, fresh.clone());
          if (request.mode === 'navigate') {
            await cache.put('./index.html', fresh.clone());
          }
        } catch (e) {}
      }
      return fresh;
    } catch (err) {
      // Offline (or the network request failed): serve the cached copy.
      const cached = await cache.match(request, { ignoreSearch: true });
      if (cached) return cached;

      if (request.mode === 'navigate') {
        const shell = await cache.match('./index.html');
        if (shell) return shell;
      }

      return new Response('오프라인 상태입니다. 연결 후 다시 시도해 주세요.', {
        status: 503,
        statusText: 'Offline',
        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      });
    }
  })());
});
