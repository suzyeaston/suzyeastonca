/* Only the Pocket shell is cached; never intercept other site routes or media. */
const PREFIX = 'suzy-toast-pocket:' + self.registration.scope + ':v';
const CACHE = PREFIX + '1';
const SHELL = ['index.html', 'style.css', 'app.mjs', 'core.mjs', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
const urls = SHELL.map(path => new URL(path, self.registration.scope).href);
const index = new URL('index.html', self.registration.scope).href;
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(urls)));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(PREFIX) && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const root = self.registration.scope;
  if (url.origin !== new URL(root).origin) return;
  const isEntry = request.mode === 'navigate' && (url.href === root || url.href === index);
  if (!isEntry && !urls.includes(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    return (await cache.match(isEntry ? index : request)) || fetch(request);
  })());
});
