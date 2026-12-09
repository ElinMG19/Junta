// The publisher sets the build from the packaged HTML/manifest/icon contents.
const scope = new URL(self.registration.scope);
const prefix = 'junta-offline-' + encodeURIComponent(scope.href) + ':';
const cacheName = prefix + '3c29680578993111';
const file = name => new URL(name, scope).href;
const index = file('index.html');
const urls = [index, ...['manifest.webmanifest', 'icon-192.png', 'icon-512.png',
  'apple-touch-icon.png'].map(file)];
const knownFiles = new Set(urls);

// addAll commits the complete shell together. The previous version continues
// serving its clients until they close, even if a new installation fails.
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(urls.map(url => new Request(url, {cache: 'reload'})));
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(prefix) && name !== cacheName)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.headers.has('range')) return;
  const url = new URL(request.url);
  if (url.origin !== scope.origin) return;
  const page = request.mode === 'navigate'
    && (url.pathname === scope.pathname || url.pathname === new URL(index).pathname);
  const key = page ? index : url.href;
  if (!knownFiles.has(key)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const hit = await cache.match(key);
    return hit || fetch(request);
  })());
});
