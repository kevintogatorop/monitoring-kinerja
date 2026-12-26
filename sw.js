// Service worker: simpan kerangka aplikasi agar bisa dibuka tanpa internet.
// Naikkan VERSION setiap kali file aplikasi diubah supaya HP mengambil versi baru.
const VERSION = 'pkp-v18';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/config.js', 'js/data/backend.js', 'js/data/demo-seed.js', 'js/data/idb.js',
  'js/data/store.js', 'js/fitur/admin/klaster.js', 'js/fitur/admin/pengguna.js', 'js/fitur/akun/masuk.js',
  'js/fitur/akun/menu.js', 'js/fitur/arahan/arahan.js', 'js/fitur/arahan/baca.js', 'js/fitur/beranda/kapus.js',
  'js/fitur/beranda/ringkas.js', 'js/fitur/berkas/berkas.js', 'js/fitur/impor/impor-dialog.js', 'js/fitur/impor/rpk-import.js',
  'js/fitur/impor/xlsx.js', 'js/fitur/kinerja/beranda.js', 'js/fitur/kinerja/hitung.js', 'js/fitur/kinerja/indikator.js',
  'js/fitur/kinerja/isian.js', 'js/fitur/kinerja/katalog.js', 'js/fitur/kinerja/klaster.js', 'js/fitur/kinerja/petunjuk.js',
  'js/fitur/kinerja/pkp.js', 'js/fitur/kinerja/rekap.js', 'js/fitur/kinerja/unduh.js', 'js/fitur/kinerja/verifikasi.js',
  'js/fitur/papan/aksi.js', 'js/fitur/papan/kartu-dialog.js', 'js/fitur/papan/kartu.js', 'js/fitur/papan/papan.js',
  'js/fitur/papan/pilih.js', 'js/fitur/papan/seret.js', 'js/fitur/percakapan/composer.js', 'js/fitur/percakapan/timeline.js',
  'js/fitur/tugas/tugas.js', 'js/inti/arahan.js', 'js/inti/format.js', 'js/inti/izin.js',
  'js/inti/kartu.js', 'js/inti/ops.js', 'js/inti/pantau.js', 'js/main.js',
  'js/ui/dialog.js', 'js/ui/ikon.js', 'js/ui/kerangka.js', 'js/ui/konteks.js',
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
