# Monitoring Kinerja Digital Puskesmas Abung Kunang

_Pemantauan Penilaian Kinerja Puskesmas (PKP) Abung Kunang_

Aplikasi untuk mengisi dan memantau **Penilaian Kinerja Puskesmas** per klaster: nilai manajemen (0/4/7/10), pencapaian
pelayanan per bulan, rekapitulasi tribulan/semester/tahunan, lembar verifikasi, serta foto dan dokumen bukti per indikator.
Rumusnya mengikuti file Excel Dinas Kesehatan dengan perbaikan pada rumus yang salah.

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
js/katalog.js                             daftar indikator & pola rumus (dibuat otomatis dari Excel)
js/hitung.js                              mesin hitung (rumus Excel yang sudah diperbaiki)
js/store.js                               sinkron & antrean offline
js/backend.js, js/demo-seed.js            penghubung server / mode demo
js/core.js, js/idb.js                     logika bersama, penyimpanan perangkat
apps-script/Code.gs, appsscript.json      backend Google Apps Script
```
