// Service Worker do Diário de Treino — suporte offline e cache de app shell, CDN e fontes

const CACHE_NAME = 'diario-treino-v1';

const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './config.js',
  './css/styles.css',
  './js/app.js',
  './js/auth.js',
  './js/data.js',
  './js/storage.js',
  './js/sync.js',
  './js/utils.js',
  './js/views.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/icon.svg',
];

const EXTERNAL_PRECACHE = [
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm',
  'https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700;800&family=Inter:wght@400;500;600;700&display=swap',
];

const CACHEABLE_EXTERNAL_HOSTS = new Set([
  'cdn.jsdelivr.net',
  'fonts.googleapis.com',
  'fonts.gstatic.com',
]);

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      await cache.addAll(APP_SHELL);
      // Tenta pré-cachear CDN e fontes sem bloquear instalação caso esteja offline
      await Promise.allSettled(
        EXTERNAL_PRECACHE.map(async (url) => {
          const req = new Request(url, { mode: 'cors' });
          const res = await fetch(req);
          if (res && res.ok) {
            await cache.put(req, res);
          }
        })
      );
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Nunca interceptar ou cachear requisições de API/Auth do Supabase
  if (url.hostname.endsWith('.supabase.co') || url.hostname.endsWith('.supabase.in')) {
    return;
  }

  // Navegação de página: rede primeiro, fallback para index.html em cache
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const networkRes = await fetch(request);
          if (networkRes && networkRes.ok) {
            const cache = await caches.open(CACHE_NAME);
            cache.put('./index.html', networkRes.clone());
          }
          return networkRes;
        } catch {
          const cached = await caches.match('./index.html');
          return cached || Response.error();
        }
      })()
    );
    return;
  }

  // CDN do supabase-js e Google Fonts: cache-first com atualização em segundo plano
  if (CACHEABLE_EXTERNAL_HOSTS.has(url.hostname)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(request);
        const networkPromise = fetch(request)
          .then((res) => {
            if (res && (res.ok || res.type === 'opaque')) {
              cache.put(request, res.clone());
            }
            return res;
          })
          .catch(() => null);

        return cached || (await networkPromise) || Response.error();
      })()
    );
    return;
  }

  // Arquivos locais do próprio app: stale-while-revalidate
  if (url.origin === self.location.origin) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(request);
        const networkPromise = fetch(request)
          .then((res) => {
            if (res && res.ok) {
              cache.put(request, res.clone());
            }
            return res;
          })
          .catch(() => null);

        return cached || (await networkPromise) || Response.error();
      })()
    );
  }
});
