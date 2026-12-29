const VERSION = '1.0.0';
const APP = 'anunnaki-app-' + VERSION;
const IMG = 'anunnaki-img-v1';
const IMG_MAX = 80;
const Q = '?v=' + VERSION;
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css' + Q, 'js/app.js' + Q,
  'data/posts.json' + Q, 'data/story.json' + Q, 'data/content.en.json' + Q, 'strings/en.json' + Q, 'data/content.fr.json' + Q, 'strings/fr.json' + Q,
  'fonts/figtree-latin.woff2', 'fonts/figtree-latin-ext.woff2', 'fonts/fraunces-latin.woff2', 'fonts/fraunces-latin-ext.woff2',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'];
const FALLBACK = '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360"><rect width="640" height="360" fill="#1d2a3a"/><g transform="translate(272 132) scale(2)" fill="none" stroke="#d9a441" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 38h40M9 38v-8h30v8M14 30v-7h20v7M19 23v-6h10v6"/><path d="M24 3l1.8 4.2L30 9l-4.2 1.8L24 15l-1.8-4.2L18 9l4.2-1.8z" fill="#d9a441" stroke="none"/></g></svg>';
const fallback = () => new Response(FALLBACK, { headers: { 'content-type': 'image/svg+xml' } });
self.addEventListener('install', (e) => { e.waitUntil(caches.open(APP).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('anunnaki-') && k !== APP && k !== IMG).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
async function image(req) {
  const c = await caches.open(IMG);
  const hit = await c.match(req.url);
  if (hit) return hit;
  try {
    const res = await fetch(req.url, { mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (res.ok) {
      await c.put(req.url, res.clone());
      const ks = await c.keys();
      for (let i = 0; i < ks.length - IMG_MAX; i++) await c.delete(ks[i]);
    }
    return res.ok ? res : fallback();
  } catch { return fallback(); }
}
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.hostname === 'pbs.twimg.com') { e.respondWith(image(req)); return; }
  if (u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((r) => (r.ok ? r : caches.match('index.html'))).catch(() => caches.match('index.html')));
    return;
  }
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
});
