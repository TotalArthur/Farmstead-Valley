// Pages: network first, so a new release shows at once. Art and code: serve from cache, refresh behind the scenes.
// The page registers this file as /sw.js?v=<version>, so every release starts with an empty cache.
const CACHE = `farmstead-${new URL(location.href).searchParams.get('v')}`;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const { request } = e;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE), hit = await cache.match(request);
    const fresh = fetch(request).then(r => { if (r.ok) cache.put(request, r.clone()); return r; });
    if (hit && request.mode !== 'navigate') { fresh.catch(() => {}); return hit; }
    return fresh.catch(() => hit ?? Response.error());
  })());
});
