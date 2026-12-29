// Работа без интернета: всё приложение лежит в кэше, обновления подтягиваются в фоне
const CACHE = 'webgym-7', POSTERS = 'webgym-posters';
const FILES = ['./', 'manifest.webmanifest', 'lib/Sortable.min.js', 'lib/pdf.min.js', 'lib/pdf.worker.min.js', 'lib/manrope-latin.woff2', 'lib/manrope-cyrillic.woff2', 'icons/w-180.png', 'icons/w-192.png', 'icons/w-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
// на *.github.io кэш общий для всех сайтов аккаунта, поэтому удаляем только свои старые версии
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('webgym-') && k !== CACHE && k !== POSTERS).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  if (r.url.startsWith(self.registration.scope + 'w/')) { // плакаты не меняются: сначала кэш
    e.respondWith(caches.open(POSTERS).then(async c => await c.match(r) || fetch(r).then(a => { if (a.ok) c.put(r, a.clone()); return a; })));
    return;
  }
  const key = r.mode === 'navigate' ? new URL('./', self.registration.scope).href : r;
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(key);
    const net = fetch(key).then(a => { if (a.ok) c.put(key, a.clone()); return a; });
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net;
  }));
});
// страница присылает список плакатов, докачиваем недостающие по шесть
self.addEventListener('message', e => e.waitUntil(caches.open(POSTERS).then(async c => {
  const have = new Set((await c.keys()).map(k => k.url)), todo = e.data.map(u => new URL(u, self.registration.scope).href).filter(u => !have.has(u));
  while (todo.length) await Promise.all(todo.splice(0, 6).map(u => c.add(u).catch(() => {})));
})));
