// Service worker. The build fills in the version and the file list (vite.config.ts).
// It keeps this game's own files and nothing else, and it sends nothing anywhere.

const PREFIX = `reaction-rangers ${self.registration.scope} `;
const CACHE = PREFIX + '__VERSION__';
const FILES = __FILES__;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    // Only this game's old versions. Other pages on the same address keep their caches.
    for (const key of await caches.keys()) if (key.startsWith(PREFIX) && key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return;
  if (e.request.mode === 'navigate') {
    // The newest page when there is a connection, the kept one when there is not. Ask the server rather
    // than the browser's cache: GitHub Pages lets a page be reused for 10 minutes, and after an update
    // that old page would ask for files that are gone.
    e.respondWith(fetch(e.request, { cache: 'no-cache' }).catch(async () => (await caches.match('./', { cacheName: CACHE })) ?? Response.error()));
    return;
  }
  e.respondWith(caches.match(e.request, { cacheName: CACHE }).then(async (hit) => {
    if (hit) return hit;
    const got = await fetch(e.request);
    // Music is 7 MB in all, so a track is kept only once it has been played.
    if (got.status === 200 && url.pathname.endsWith('.mp3')) {
      const copy = got.clone();
      e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => undefined));
    }
    return got;
  }));
});
