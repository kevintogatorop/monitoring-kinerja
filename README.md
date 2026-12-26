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
js/main.js                                titik mulai: memasang fitur & event global
js/inti/                                  logika murni: format, izin, applyOp
js/data/                                  sinkron, antrean offline, server/mode demo
js/ui/                                    kerangka layar, dialog, ikon
js/fitur/kinerja/                         PKP: katalog (otomatis dari Excel), hitung, layar
js/fitur/tugas/, js/fitur/papan/          papan kerja: Tugas saya, papan per klaster, kartu bergaya chat
js/fitur/arahan/                          arahan kegiatan & klaster, tanda dibaca, bulatan belum dibaca, pengingat WhatsApp
js/fitur/…                                akun (tab Saya), admin, berkas, percakapan
tests/                                    node --test rpk-kanban/tests/kartu.test.mjs; node rpk-kanban/tests/server-kartu.test.cjs rpk-kanban/apps-script/Code.gs
apps-script/Code.gs, appsscript.json      backend Google Apps Script
```
