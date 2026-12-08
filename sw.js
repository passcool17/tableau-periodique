// Versioned service worker. Bump VERSION (and VERSION in js/app.js) at each release.
const VERSION = '0.3.0';
const CACHE = `tableau-periodique-${VERSION}`;
const CORE = ['./', 'index.html', 'css/app.css', 'manifest.webmanifest', 'fonts/bricolage-grotesque-wght.woff2',
  'js/app.js', 'js/ui.js', 'js/table.js', 'js/spiral.js', 'js/aufbau.js', 'js/orbital.js', 'js/viewer.js',
  'js/magnifier.js', 'js/i18n/en.js', 'js/i18n/fr.js', 'js/data/elements.js', 'js/data/nist.js', 'js/data/sources.js',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('tableau-periodique-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((r) => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put('index.html', copy)); } return r; })
      .catch(() => caches.match('index.html')));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((r) => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return r;
  })));
});
