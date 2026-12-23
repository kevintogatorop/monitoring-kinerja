// Service worker: simpan kerangka aplikasi agar bisa dibuka tanpa internet.
// Naikkan VERSION setiap kali file aplikasi diubah supaya HP mengambil versi baru.
const VERSION = 'rpk-v9';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/config.js', 'js/app.js', 'js/store.js', 'js/core.js', 'js/idb.js', 'js/backend.js', 'js/demo-seed.js',
  'js/xlsx.js', 'js/rpk-import.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', e => {
  // cache: 'reload' = ambil langsung dari server, bukan salinan lama di cache HTTP browser
  e.waitUntil(caches.open(VERSION)
    .then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // API Google tidak disentuh
  // config.js: utamakan jaringan agar perubahan URL API langsung terpakai
  const networkFirst = url.pathname.endsWith('/js/config.js');
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    if (networkFirst) {
      try { const r = await fetch(e.request); cache.put(e.request, r.clone()); return r; } catch { /* offline */ }
    }
    const hit = await cache.match(e.request, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const r = await fetch(e.request);
      if (r.ok) cache.put(e.request, r.clone());
      return r;
    } catch {
      if (e.request.mode === 'navigate') return cache.match('index.html');
      return new Response('', { status: 504 });
    }
  })());
});
