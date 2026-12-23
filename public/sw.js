// Doar fișiere statice, fără nicio pagină sau răspuns cu date personale.
const NAME = 'static-v1',
  OFFLINE = '/offline.html';
self.addEventListener('install', (e) =>
  e.waitUntil(
    caches
      .open(NAME)
      .then((c) => c.add(OFFLINE))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((k) => Promise.all(k.filter((x) => x !== NAME).map((x) => caches.delete(x))))
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.mode === 'navigate') {
    e.respondWith(
      fetch(e.request).catch(
        async () =>
          (await caches.match(OFFLINE)) || new Response('Fără conexiune', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }),
      ),
    );
    return;
  }
  if (/^\/(_next\/static|icons)\//.test(u.pathname))
    e.respondWith(
      caches.match(e.request).then(
        (hit) =>
          hit ||
          fetch(e.request).then((r) => {
            if (r.ok) {
              const copy = r.clone();
              caches.open(NAME).then((c) => c.put(e.request, copy));
            }
            return r;
          }),
      ),
    );
});
