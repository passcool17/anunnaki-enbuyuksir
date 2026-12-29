const VERSION = '1.2.0';
const APP = 'anunnaki-app-' + VERSION;
const IMG = 'anunnaki-img-v1';
const IMG_MAX = 80;
const Q = '?v=' + VERSION;
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css' + Q, 'js/app.js' + Q, 'js/narration.js' + Q, 'js/explore.js' + Q, 'js/share.js' + Q,
  'data/explore.json' + Q, 'data/explore.en.json' + Q, 'data/explore.fr.json' + Q,
  'data/posts.json' + Q, 'data/story.json' + Q, 'data/content.en.json' + Q, 'strings/en.json' + Q, 'data/content.fr.json' + Q, 'strings/fr.json' + Q,
  'fonts/figtree-latin.woff2', 'fonts/figtree-latin-ext.woff2', 'fonts/cinzel.woff2', 'fonts/ebgaramond.woff2',
  'img/stars.svg', 'img/cuneiform.svg', 'img/clay.svg', 'img/cosmos.svg',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'];
// 7x3 is a marker size no real post image has: the page swaps in its own fallback art and text.
const FALLBACK = '<svg xmlns="http://www.w3.org/2000/svg" width="7" height="3"><rect width="7" height="3" fill="#0b1430"/></svg>';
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
    e.respondWith(fetch(req).then((r) => (r.ok ? r : caches.open(APP).then((c) => c.match('index.html')))).catch(() => caches.open(APP).then((c) => c.match('index.html'))));
    return;
  }
  e.respondWith(caches.open(APP).then((c) => c.match(req)).then((hit) => hit || fetch(req)));
});
