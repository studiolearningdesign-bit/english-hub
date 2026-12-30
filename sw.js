const CACHE = 'english-hub-home-v1';
const root = self.registration.scope;
const urls = new Set([
  './', 'assets/hero-clean.jpg', 'assets/logo-white-lockup.webp',
  'assets/favicon.png', 'manifest.webmanifest', 'app-180.png',
  'app-192.png', 'app-512.png'
].map(path => new URL(path, root).href));

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll([...urls])));
});

self.addEventListener('activate', event => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const key = request.url === root + 'index.html' ? root : request.url;
  if (!urls.has(key)) return;

  // Refresh public files online and fall back to the last successful copy.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    let response;
    try {
      response = await fetch(request, { cache: 'no-cache' });
    } catch (error) {
      const saved = await cache.match(key);
      if (saved) return saved;
      throw error;
    }
    if (response.status === 200 && !response.redirected) {
      await cache.put(key, response.clone()).catch(console.warn);
    }
    return response;
  })());
});
