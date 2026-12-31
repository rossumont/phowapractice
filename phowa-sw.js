// Phowa Practice - keeps a copy of the app on the device so it opens without internet.
// With internet it always takes the newest file first; without it, the saved copy is used.
const C = 'phowa-offline-v1';
const key = u => { const x = new URL(u); return x.origin + x.pathname.replace(/index\.html$/, ''); };
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(C), base = self.registration.scope;
    await Promise.allSettled([base, new URL('phowa-icon.png', base).href].map(async u => {
      const r = await fetch(u, { cache: 'reload' }); if (r.ok) await c.put(key(u), r);
    }));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('phowa-offline-') && k !== C) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url);
  if (q.method !== 'GET' || u.origin !== location.origin) return;
  const page = q.mode === 'navigate';
  if (!page && !/phowa-icon\.png$/i.test(u.pathname)) return;
  const saved = async () => (await caches.open(C)).match(key(q.url));
  const net = fetch(q.url, { cache: 'no-cache', credentials: 'same-origin' }).then(async r => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(C).then(c => c.put(key(q.url), copy)).catch(() => {})); }
    return r;
  });
  e.respondWith((async () => {
    const wait = new Promise(res => setTimeout(res, 4000, null));
    let r = null;
    try { r = await Promise.race([net, wait]); } catch (x) {}
    if (r && r.ok) return r;
    const s = await saved();
    if (s) { net.catch(() => {}); return s; }
    return r || net;
  })());
});
