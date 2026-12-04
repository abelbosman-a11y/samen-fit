importScripts('data/bestanden.js');
const NAAM = 'samen-fit-' + BESTANDEN.length + '-' + (self.registration.scope.includes('/test/') ? 'test' : 'live');
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(NAAM).then((c) => c.addAll(BESTANDEN.concat(['./', 'data/bestanden.js']))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('samen-fit-') && k !== NAAM && k.endsWith(NAAM.slice(-4)) ).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// Network first (so an update shows up), the cache when offline.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then((r) => { const kopie = r.clone(); caches.open(NAAM).then((c) => c.put(e.request, kopie)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
