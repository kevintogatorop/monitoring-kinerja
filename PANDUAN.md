# Panduan Pemasangan Monitoring Kinerja Digital Puskesmas Abung Kunang

Aplikasi ini terdiri dari 3 bagian, semuanya gratis:

| Bagian | Tempat | Isi |
|---|---|---|
| Database | Google Sheets (akun Google Puskesmas) | Pengguna, klaster, isian PKP, verifikasi, catatan |
| Penyimpanan foto | Google Drive (akun yang sama) | Folder "Monitoring Kinerja - Bukti Kegiatan" (privat) |
| Aplikasi | GitHub Pages | Halaman web yang bisa dipasang di HP |

Waktu pemasangan: ±30 menit. Ikuti urutannya.

---

## Langkah 1 — Siapkan database (Google Sheets + Apps Script)

1. Masuk ke akun Google Puskesmas, buka **https://sheets.new**. Beri nama, misalnya `Database Monitoring Kinerja`.
2. Menu **Ekstensi → Apps Script**. Tab baru terbuka.
3. Di file `Code.gs`, hapus semua isinya, lalu tempel seluruh isi file **`apps-script/Code.gs`**. Klik ikon simpan.
4. Klik ikon roda gigi (**Setelan project**) → centang **"Tampilkan file manifes appsscript.json di editor"**.
   Kembali ke Editor, buka `appsscript.json`, ganti isinya dengan isi file **`apps-script/appsscript.json`**. Simpan.
5. Di bilah atas, pilih fungsi **`setup`** lalu klik **Jalankan**.
   - Google meminta izin: **Tinjau izin** → pilih akun → **Lanjutan** → **Buka project (tidak aman)** → **Izinkan**.
     Peringatan ini normal untuk skrip buatan sendiri; skrip hanya mengakses Sheet ini dan folder Drive yang ia buat.
6. Lihat **Log eksekusi** di bawah. Akan muncul:
   `Admin pertama dibuat. Email: ... PIN: 123456`
   **Catat email dan PIN ini.** Ini akun admin (Kepala Puskesmas).
7. Klik **Terapkan → Deployment baru** → ikon roda gigi → **Aplikasi web**:
   - Deskripsi: `Monitoring Kinerja Digital Puskesmas Abung Kunang`
   - Jalankan sebagai: **Saya**
   - Yang memiliki akses: **Siapa saja**
   - Klik **Terapkan**, lalu **salin URL Aplikasi web** (berakhiran `/exec`).

> **Kenapa "Siapa saja"?** Aplikasi di HP memanggil skrip tanpa login Google. Keamanan dijaga oleh login
> email + PIN di aplikasi. Data tetap tersimpan di Drive akun Puskesmas dan tidak bisa dibuka tanpa login aplikasi.

Kalau lupa PIN admin: di editor Apps Script jalankan fungsi `resetPinAdmin`, PIN baru muncul di log.

---

## Langkah 2 — Unggah aplikasi ke GitHub Pages

1. Masuk ke **github.com** → tombol **New** (repository baru).
   - Nama: `monitoring-kinerja`
   - Pilih **Public** (GitHub Pages gratis hanya untuk repositori publik).
   - Klik **Create repository**.
2. Di halaman repositori kosong, klik **"uploading an existing file"**.
   Seret **semua isi** folder aplikasi ini (`index.html`, `manifest.webmanifest`, `sw.js`, folder `css`, `js`, `icons`,
   `apps-script`, dan file `.md`) ke halaman itu. Klik **Commit changes**.
3. Buka file **`js/config.js`** di GitHub → ikon pensil (Edit). Isi `API_URL` dengan URL dari Langkah 1.7:
   ```js
   API_URL: 'https://script.google.com/macros/s/XXXXXXXX/exec',
   ```
   Nama aplikasi dan subjudul bisa diubah di `NAMA_APLIKASI` dan `SUBJUDUL`. Klik **Commit changes**.
4. **Settings → Pages** → Source: **Deploy from a branch** → Branch: **main**, folder **/ (root)** → **Save**.
5. Tunggu 1–2 menit. Alamat aplikasi muncul di halaman itu, misalnya
   `https://namaakun.github.io/monitoring-kinerja/`

> Repositori publik berarti **kode** aplikasi bisa dilihat orang, tetapi **tidak ada data, PIN, atau foto** di sana.
> Semua data ada di Google Sheet/Drive Puskesmas.

**Ingin mencoba dulu tanpa database?** Lewati langkah 2.3 (biarkan `API_URL` kosong). Aplikasi berjalan dalam
**mode demo** dengan data contoh yang hanya tersimpan di perangkat masing-masing.

---

## Langkah 3 — Pasang di HP

- **Android (Chrome):** buka alamat aplikasi → menu **⋮** → **Instal aplikasi** / **Tambahkan ke layar utama**.
- **iPhone (Safari):** buka alamat aplikasi → tombol **Bagikan** → **Tambahkan ke Layar Utama**.
- **Laptop (Chrome/Edge):** ikon instal di ujung kanan bilah alamat.

Setelah terpasang, aplikasi bisa dibuka tanpa internet (lihat bagian Offline).

---

## Langkah 4 — Mulai menggunakan

Fitur utama adalah **papan kerja** seperti Trello: setiap klaster punya kegiatan dengan penanggung jawab, tenggat, dan status.
Hasilnya diukur dengan **Penilaian Kinerja Puskesmas (PKP)** sesuai file Excel Dinas Kesehatan (105 indikator Klaster 1,
185 indikator Klaster 2–5). Di bawah ada 4 tab seperti WhatsApp: **Tugas · Papan · Kinerja · Saya**.

1. Masuk dengan email + PIN admin → **Saya → Ganti PIN**.
2. **Saya → Identitas puskesmas**: isi kecamatan, kabupaten, dan **tipe puskesmas** (Rawat Inap / Non Rawat Inap). Tipe memengaruhi nilai PKP.
3. **Saya → Pengguna** → tombol hijau **+** untuk setiap staf (maksimal 50 aktif). Sampaikan email + PIN langsung ke staf.
4. Tab **Papan** → buka klaster → ikon pengaturan di kanan atas → tambahkan anggota dan perannya (Admin klaster = koordinator).
5. Admin klaster mengisi **total sasaran** tiap indikator Klaster 2–5 (saring dengan *Tanpa sasaran*).

### Peran

| Peran | Bisa apa |
|---|---|
| **Admin** | Semua klaster, pengguna, identitas puskesmas |
| **Admin klaster** | Di klasternya: anggota, sasaran, target, verifikasi, dokumen bukti, + semua yang bisa dilakukan Anggota |
| **Anggota** | Di klasternya: nilai/pencapaian bulanan, keterangan, foto bukti, catatan |
| **Pengamat** | Hanya melihat dan menulis catatan (cocok untuk tim monev Dinkes) |

### Papan kerja (seperti WhatsApp)

Setiap kegiatan punya satu ruang chat: laporan, foto, dan perubahan status tersusun seperti pesan. Statusnya:
**Rencana → Dikerjakan → Perlu Diperiksa → Selesai**. Status diubah dengan satu tombol besar, sesuai peran.

| Siapa | Yang dilakukan |
|---|---|
| **Pelaksana (penanggung jawab)** | Buka aplikasi → tab **Tugas** → ketuk kegiatan → **Mulai kerjakan** → kirim laporan/foto → **Lapor selesai** (wajib minimal 1 foto atau dokumen). Bila dikembalikan, perbaiki lalu **Lapor ulang**. |
| **Koordinator klaster** | Tab **Tugas** → *Perlu diperiksa* → ketuk kegiatan → **Setujui** atau **Kembalikan** (wajib menulis alasan). Buat kegiatan dengan tombol hijau **+**: judul, penanggung jawab, tenggat. Di laptop, kartu bisa digeser antar kolom; di HP, tekan lama kartu. |
| **Kepala Puskesmas** | Tab pertama **Beranda**: 5 ubin klaster (merah/kuning/hijau) dengan nilai PKP periode berjalan, persen kegiatan selesai, jumlah terlambat dan macet. Di bawahnya *Menunggu persetujuan*, *Terlambat*, dan *Beban kerja penanggung jawab*. Ketuk ubin untuk melihat masalah satu klaster; ketuk nama orang untuk melihat semua kegiatannya. Memberi arahan lewat **Beri arahan** di kegiatan atau **Arahan klaster** di halaman klaster. |
| **Pengamat** | Melihat papan dan menulis catatan. |

### Arahan dan pengingat
- **Arahan untuk satu kegiatan:** koordinator/Kapus membuka kegiatan → **Beri arahan** → tulis → Kirim. Arahan disematkan di atas kegiatan.
  Penanggung jawab melihat bulatan hijau bergambar paku di daftar Tugas, membuka kegiatan, lalu menekan **Siap, dimengerti**.
  Pemberi arahan melihat "Dibaca <nama> · jam" atau "Belum dibaca penanggung jawab".
- **Arahan untuk seluruh klaster:** Kapus (Beranda → ubin klaster → **Arahan klaster**) atau koordinator (Papan klaster → ikon paku di atas).
  Arahan tampil paling atas di Tugas setiap anggota dan koordinator klaster sampai mereka menekan **Siap, dimengerti**.
  Pengirim melihat "Dibaca 5 dari 7" beserta nama yang belum membaca, dan bisa **Bagikan ke grup WhatsApp**.
- **Bulatan hijau berangka** = jumlah pesan, foto, atau perubahan baru dari orang lain sejak kegiatan itu terakhir dibuka (dicatat di HP masing-masing).
  Kegiatan dengan arahan atau kabar baru naik ke atas daftar Tugas. Angka yang sama tampil di tab pertama dan, bila HP mendukung, di ikon aplikasi.
- **Pengingat tenggat:** bilah di atas Tugas menyebut tugas yang lewat tenggat dan yang bertenggat 3 hari lagi atau kurang.
  Koordinator/Kapus bisa menekan **Ingatkan lewat WhatsApp** di kegiatan: WhatsApp terbuka dengan pesan pengingat dan tautan ke kegiatan itu, tinggal pilih orangnya.
- Aplikasi tidak mengirim notifikasi saat tertutup (butuh layanan berbayar/server tambahan). Pengingat muncul saat aplikasi dibuka, dan lewat WhatsApp.

- **Terlambat** = tenggat lewat dan belum selesai. **Macet** = sedang dikerjakan/diperiksa tetapi 14 hari tanpa kabar.
- Ubin **merah** = PKP Kurang, atau ≥3 kegiatan terlambat, atau ≥30% kegiatan aktif terlambat/macet. **Kuning** = PKP Cukup atau ada yang terlambat/macet. Aturannya di `js/inti/pantau.js`.
- **Kegiatan ↔ indikator PKP:** saat membuat/mengubah kegiatan, koordinator mencentang indikator PKP yang didukungnya (maks 10).
  Kartu kegiatan lalu menampilkan nilai indikator itu; halaman indikator menampilkan *Kegiatan yang mendukung indikator ini* dan
  tombol **Buat kegiatan untuk indikator ini**. Di Beranda Kapus, ubin klaster menampilkan *Indikator Kurang tanpa kegiatan*.
- **Impor RPK dari Excel:** tab **Papan** → **Impor RPK dari Excel** (koordinator). Satu kegiatan RPK menjadi satu kartu per bulan
  pelaksanaan dengan tenggat akhir bulan. Impor ulang file yang sudah dibetulkan aman: hanya isian RPK yang diperbarui, status/PJ/tenggat/foto tidak berubah.
- Kegiatan dari RPK lama tampil di papan sesuai bulannya. Kegiatan tanpa penanggung jawab tidak masuk daftar tugas siapa pun;
  koordinator memberinya PJ lewat *rincian kegiatan → Ubah kegiatan* (saring dengan *Tanpa PJ* di papan).

### Mengisi PKP (tab Kinerja)

1. Pilih bulan di kanan atas (mis. **Des 2026 ▾**), lalu buka klaster.
2. **Klaster 1:** ketuk nilai **0 / 4 / 7 / 10**. Ketuk nama indikator untuk membaca arti tiap nilai. Ketuk nilai yang sama lagi untuk mengosongkan.
   Nilai tribulan memakai isian terakhir sampai akhir tribulan itu. Indikator yang belum pernah diisi dihitung 0.
3. **Klaster 2–5:** ketik pencapaian **bulan itu saja**, bukan akumulasi. Di laptop, **Enter** pindah ke indikator berikutnya.
4. Foto, dokumen, dan catatan menempel pada indikatornya: ketuk nama indikator → *Catatan dan foto bukti* / *Dokumen bukti*.
5. Setiap perubahan tercatat (siapa, kapan, dari berapa ke berapa) di catatan indikator.

### Rekapitulasi dan Verifikasi

- **Rekapitulasi** terisi otomatis untuk Tribulan I–IV, Semester I–II, dan Tahunan. Bisa dicetak/PDF atau diunduh (CSV), termasuk semua isian.
- **Verifikasi**: pilih periode, ketuk baris, isi Analisa, Kesimpulan, Rencana Tindak Lanjut, Target Penyelesaian. Wajib untuk semua baris.
- Rumus file Excel Dinkes yang salah **sudah diperbaiki**, jadi angkanya bisa berbeda dari file asli. Cakupan tribulan dibandingkan dengan 1/4 target setahun, semester dengan 1/2.
- Pengguna yang hanya punya akses ke satu klaster hanya melihat bagian klasternya; kategori akhir tampil bagi yang punya akses ke semua klaster.

---

## Offline

- Data dan foto yang pernah dibuka tersimpan di HP. Staf bisa mengisi nilai, menulis catatan, dan memotret bukti
  tanpa sinyal. Ikon awan di pojok kanan atas berubah dan menampilkan angka perubahan yang menunggu dikirim.
- Begitu ada sinyal, semua perubahan terkirim otomatis.
- Pengguna harus **masuk sekali saat online** di setiap HP.
- Jangan **Keluar** saat masih ada perubahan menunggu; aplikasi akan memperingatkan.

---

## Memperbarui aplikasi

- **File aplikasi** (HTML/JS/CSS): unggah file baru ke GitHub, lalu **naikkan `VERSION`** di `sw.js`
  (misalnya `pkp-v15` → `pkp-v16`) supaya HP mengambil versi baru.
- **Code.gs:** tempel kode baru di Apps Script → **Terapkan → Kelola deployment** → ikon pensil → Versi: **Versi baru**
  → **Terapkan**. URL `/exec` tetap sama, tidak perlu mengubah `config.js`.

## Beralih dari versi RPK ke PKP (sekali saja)

1. Tempel **Code.gs** baru di Apps Script lalu Deploy versi baru (cara di atas). Tab `Indikator`, `Verifikasi`, `Profil` dibuat otomatis.
2. Buka alamat `/exec` di browser: harus tertulis `"versi":"pkp1"`.
3. Unggah file aplikasi ke GitHub; hapus `js/xlsx.js` dan `js/rpk-import.js` di sana.
4. Data RPK lama **tidak dihapus**: sejak papan kerja (Code.gs `pkp2`) kegiatan RPK tampil lagi di tab Papan. Fungsi `hapusDataRPK` sudah dihapus.

## Memasang papan kerja (Code.gs pkp2, sekali saja)

1. Tempel **Code.gs** baru di Apps Script lalu Deploy versi baru (sudah termasuk arahan & tanda dibaca; tidak ada kolom baru untuk itu). Tab `Kartu` mendapat 4 kolom baru di belakang secara otomatis (`pj_id`, `checklist`, `kembali`, `indikator`); jangan menggeser kolom lain.
2. Buka alamat `/exec`: harus tertulis `"versi":"pkp2"`.
3. Baru setelah itu unggah file aplikasi ke GitHub (VERSION `pkp-v18`). Bila aplikasi lebih dulu terpasang, tab Tugas/Papan menampilkan pesan "aktif setelah admin memasang Code.gs terbaru"; PKP tetap jalan.

## Indikator atau target berubah (file PKP baru dari Dinkes)

- Target per indikator bisa diubah admin klaster di layar indikator, kecuali yang targetnya berupa batas (mis. ≤20%).
- Bila daftar indikator berubah: jalankan `python tools/buat-katalog.py "<file>.xlsx" rpk-kanban/js/fitur/kinerja/katalog.js` (butuh `openpyxl`).
  Id isian memakai nomor baris Excel, jadi bila susunan baris berubah, isian lama harus dipetakan ulang dulu.

## Cadangan data

- Google Sheet: **File → Buat salinan** secara berkala (misalnya tiap akhir bulan).
- Foto: folder **"Monitoring Kinerja - Bukti Kegiatan"** di Drive, tersusun per klaster (`PKP 2026 - Klaster 2`, dst.).
- Foto dan dokumen yang dihapus di aplikasi hanya disembunyikan; datanya tetap ada di Sheet/Drive.

## Batasan prototipe

- Login memakai email + PIN 6 angka (dikunci 15 menit setelah 5 kali salah). Untuk penggunaan jangka panjang,
  pertimbangkan login dengan akun Google.
- Semua permintaan dijalankan atas nama akun Google pemilik skrip; Apps Script membatasi ±30 permintaan bersamaan,
  cukup untuk 50 pengguna.
- Foto diperkecil otomatis (maks. 1280 px, ±180 KB) sebelum diunggah agar hemat kuota.
- **Dokumen bukti** (PDF, Word .docx, Excel .xlsx) hanya diunggah dan dihapus oleh **admin klaster / admin utama**. Anggota tetap bisa mengirim foto.
- Dokumen PDF, Word (.docx), dan Excel (.xlsx): maksimal **10 MB per berkas** (disarankan < 5 MB). Format lama .doc/.xls tidak diterima — simpan ulang sebagai .docx/.xlsx atau PDF. Word yang berisi banyak gambar sebaiknya disimpan sebagai PDF.
- Jika dua orang mengubah bulan yang sama pada indikator yang sama saat offline, perubahan yang terkirim terakhir yang dipakai.
