const CACHE_NAME = 'voyage-journal-shell-v10';
const CDN_CACHE_NAME = 'voyage-journal-cdn-v1';

const APP_SHELL_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png',
  './storage.js',
  './cities.js',
  './geo-transform.js',
  './map-core.js',
  './map-osm.js',
  './map-amap.js',
  './app.js',
  './routing.js',
  './itinerary.js',
  './spot-modal.js',
  './trip-modal.js',
  './packing.js',
  './transit-ui.js',
  './expenses.js',
  './map-ui.js',
  './journal.js',
  './advisor.js',
  './vouchers.js',
  './reminders.js',
  './weather.js',
  './cloud-sync.js',
];

const CACHEABLE_CDN_PREFIXES = [
  'https://cdn.tailwindcss.com',
  'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/',
];

const offlineFallbackResponse = () =>
  new Response('Offline', { status: 503, statusText: 'Offline', headers: { 'Content-Type': 'text/plain; charset=utf-8' } });

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(
          APP_SHELL_ASSETS.map((url) =>
            cache.add(new Request(url, { cache: 'reload' })).catch(() => null)
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  const validCaches = new Set([CACHE_NAME, CDN_CACHE_NAME]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => !validCaches.has(k)).map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // Cache essential third-party shell scripts (Tailwind CSS & html2canvas) so offline PWA remains styled
  if (url.origin !== self.location.origin) {
    const isCacheableCdn = CACHEABLE_CDN_PREFIXES.some((prefix) => url.href.startsWith(prefix));
    if (!isCacheableCdn) return;

    event.respondWith(
      caches.open(CDN_CACHE_NAME).then((cache) =>
        cache.match(request).then((cached) => {
          const networkFetch = fetch(request)
            .then((response) => {
              if (response && (response.ok || response.type === 'opaque')) {
                cache.put(request, response.clone()).catch(() => {});
              }
              return response;
            })
            .catch(() => cached || offlineFallbackResponse());
          return cached || networkFetch;
        })
      )
    );
    return;
  }

  // Navigation requests: network-first with cached index.html fallback for offline launch
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => caches.match('./index.html', { ignoreSearch: true }).then((r) => r || offlineFallbackResponse()))
    );
    return;
  }

  // Same-origin static assets: stale-while-revalidate with ignoreSearch so ?v=... hits precache cleanly
  const canonicalKey = new Request(url.origin + url.pathname);
  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(canonicalKey, copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => cached || offlineFallbackResponse());

      return cached || networkFetch;
    })
  );
});