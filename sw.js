const CACHE_NAME = 'veer-prime-v2';
const CORE_SHELL = [
  './',
  './index.html',
  './offline-api.js',
  './nav-stability.js',
  './index-kU2zgAIo.js',
  './index-tPJ27dZe.css',
  './core_batches.json',
  './topic_chunk_map.json'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(CORE_SHELL.map((u) => cache.add(u)))
    )
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/proxy/')) return;

  if (/\/(chunk_\d+\.json|index-[^/]+\.(js|css))$/i.test(url.pathname)) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        const fresh = await fetch(req);
        if (fresh && fresh.ok) cache.put(req, fresh.clone());
        return fresh;
      })
    );
    return;
  }

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(req);
      const netPromise = fetch(req).then((fresh) => {
        if (fresh && fresh.ok) cache.put(req, fresh.clone());
        return fresh;
      }).catch(() => null);
      if (cached) return cached;
      const netRes = await netPromise;
      if (netRes) return netRes;
      if (req.mode === 'navigate') return cache.match('./index.html');
      return new Response('Offline', { status: 503 });
    })
  );
});
