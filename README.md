# Monitoring Kinerja Digital Puskesmas Abung Kunang

_Pemantauan Rencana Pelaksanaan Kegiatan Puskesmas Abung Kunang_

Aplikasi kanban sederhana (mirip Trello) untuk memantau progres **Rencana Pelaksanaan Kegiatan (RPK)** Puskesmas:
papan per klaster, kartu per kegiatan per bulan, status Belum Mulai / Sedang Berjalan / Selesai / Tidak Terlaksana,
rencana penyelesaian, foto bukti kegiatan, kalender, dan rekap bulanan.

- Gratis: Google Sheets + Google Drive + Apps Script + GitHub Pages
- Bisa dipasang di HP (PWA) dan dipakai offline
- Maksimal 50 pengguna, peran Admin / Anggota / Pengamat

Cara pasang: lihat **[PANDUAN.md](PANDUAN.md)**.

## Struktur

```
index.html, manifest.webmanifest, sw.js   kerangka aplikasi + offline
css/app.css                               tampilan
js/config.js                              pengaturan (URL API, nama aplikasi)
js/app.js                                 antarmuka
js/store.js                               sinkron & antrean offline
js/backend.js, js/demo-seed.js            penghubung server / mode demo
js/core.js, js/idb.js                     logika bersama, penyimpanan perangkat
apps-script/Code.gs, appsscript.json      backend Google Apps Script
```
