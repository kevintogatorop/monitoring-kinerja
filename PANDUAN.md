# Panduan Pemasangan Monitoring Kinerja Digital Puskesmas Abung Kunang

Aplikasi ini terdiri dari 3 bagian, semuanya gratis:

| Bagian | Tempat | Isi |
|---|---|---|
| Database | Google Sheets (akun Google Puskesmas) | Pengguna, papan, kartu kegiatan, catatan |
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

Tampilan dirancang untuk HP dan mirip WhatsApp. Di bawah ada 4 menu: **Kegiatan · Klaster · Kalender · Rekap**.
Menu lain (Pengguna, Ganti PIN, Pasang di HP, Keluar) ada di tombol **⋮** di pojok kanan atas.

1. Masuk dengan email + PIN admin → **⋮ → Ganti PIN**.
2. **⋮ → Pengguna** → tombol hijau **+** untuk setiap staf (maksimal 50 aktif). Tombol **Acak** membuat PIN awal;
   sampaikan email + PIN langsung ke staf.
3. Menu **Klaster** → buka klaster → ikon **⚙** → tambahkan anggota dan perannya.
4. **Impor RPK dari Excel** (menu ⋮ → *Impor RPK dari Excel*, atau ⚙ di klaster): pilih file RPK `.xlsx`.
   - Kolom dikenali dari judul kolom (No, Klaster, Jenis Upaya Kesehatan, Kegiatan, Tujuan, Sasaran, Target, Penanggung Jawab,
     Waktu Pelaksanaan, Kebutuhan Sumber Daya, Rincian Anggaran, Sumber Anggaran, Lintas Sektor, Indikator Kerja).
     Lembar "RPK" dipilih otomatis; lembar RUK juga bisa (tanpa kolom Waktu → bulan dipilih manual).
   - Baris bagian (YANKES / KESMAS / P2) menjadi **Bidang**; sel gabungan dan baris rincian anggaran tambahan
     (mis. transport + konsumsi) digabung ke kegiatannya. Teks file tidak diubah.
   - **Klaster per jenis upaya**: diambil dari kolom Klaster bila terisi; bila kosong, aplikasi mengusulkan — periksa sebelum impor.
   - **Bulan**: satu kartu per kegiatan per bulan sesuai Waktu Pelaksanaan (mis. "Januari-Desember 2026" → 12 kartu).
   - **Perlu diperiksa**: hitungan rincian anggaran yang tidak cocok, format angka aneh, rincian yang tampak tersalin — hanya
     peringatan; data tetap diimpor apa adanya. Perbaiki di file Excel lalu impor ulang.
   - **Impor ulang aman**: file revisi hanya memperbarui isi RPK kartu yang sudah ada; status, progres, foto, catatan,
     penanggung jawab, dan alasan/rencana yang sudah diisi staf tidak berubah, dan kartu tidak tergandakan.
   - Kolom PJ di RPK berisi jabatan ("PJ Program", "Pelaksana TU"). Orangnya tetap dipilih di Info kegiatan → Penanggung jawab.

### Peran (mengikuti Trello)

| Peran | Bisa apa |
|---|---|
| **Admin** | Semua klaster, kelola pengguna, buat/arsipkan klaster dan kegiatan |
| **Admin klaster** | Kelola anggota klasternya, arsipkan kegiatan, + semua yang bisa dilakukan Anggota |
| **Anggota** | Tambah kegiatan, ubah status & progres, kirim foto dan catatan di klaster yang ia ikuti |
| **Pengamat** | Hanya melihat dan menulis catatan (cocok untuk tim monev Dinkes) |

### Cara pakai untuk staf (seperti WhatsApp)

1. Buka aplikasi → layar **Kegiatan** langsung menampilkan **Tugas saya** bulan ini.
2. Ketuk sebuah kegiatan → terbuka seperti layar chat:
   - Ketuk status di atas: **Belum · Berjalan · Selesai · Tidak**. Saat Berjalan, atur progres dengan **−** / **+**.
   - Ketuk **📷** di bawah untuk memotret bukti (atau **📎** untuk memilih foto dari galeri). Tulisan di kotak
     ketik ikut menjadi keterangan foto.
   - Tulis perkembangan atau kendala, lalu ketuk tombol kirim.
   - Bila **Tidak** terlaksana, aplikasi meminta alasan, rencana penyelesaian, dan tanggal target baru.
3. Detail RPK (tujuan, sasaran, anggaran, indikator), jadwal, dan penanggung jawab ada di tombol **ⓘ** (Info kegiatan).
4. Di menu **Klaster**, kegiatan dikelompokkan per status (tab). **Tekan lama** sebuah kegiatan untuk memindahkan statusnya.
   Di laptop, klaster tampil sebagai kolom kanban yang bisa digeser dengan mouse.

### Untuk Kepala Puskesmas

- Layar **Kegiatan** menampilkan **Ringkasan** bulan ini di atas daftar (persen selesai, jumlah per status, yang telat).
  Kegiatan yang perlu perhatian selalu berada paling atas.
- Menu **Rekap**: progres per klaster, per petugas, daftar tidak terlaksana beserta rencananya, kegiatan lewat tenggat,
  dan kegiatan selesai tanpa foto. Bisa **Cetak / PDF** atau **Unduh Excel (CSV)**.
- Ganti bulan dengan tombol bulan (mis. **Des 2026 ▾**) di bilah atas.

---

## Offline

- Data dan foto yang pernah dibuka tersimpan di HP. Staf bisa mengubah status, menulis catatan, dan memotret bukti
  tanpa sinyal. Ikon awan di pojok kanan atas berubah dan menampilkan angka perubahan yang menunggu dikirim.
- Begitu ada sinyal, semua perubahan terkirim otomatis.
- Pengguna harus **masuk sekali saat online** di setiap HP.
- Jangan **Keluar** saat masih ada perubahan menunggu; aplikasi akan memperingatkan.

---

## Memperbarui aplikasi

- **File aplikasi** (HTML/JS/CSS): unggah file baru ke GitHub, lalu **naikkan `VERSION`** di `sw.js`
  (misalnya `rpk-v1` → `rpk-v2`) supaya HP mengambil versi baru.
- **Code.gs:** tempel kode baru di Apps Script → **Terapkan → Kelola deployment** → ikon pensil → Versi: **Versi baru**
  → **Terapkan**. URL `/exec` tetap sama, tidak perlu mengubah `config.js`.

## Cadangan data

- Google Sheet: **File → Buat salinan** secara berkala (misalnya tiap akhir bulan).
- Foto: folder **"Monitoring Kinerja - Bukti Kegiatan"** di Drive, tersusun per bulan (`2026-12`, dst.).
- Kartu dan foto yang "dihapus/diarsipkan" di aplikasi hanya disembunyikan; datanya tetap ada di Sheet/Drive.

## Batasan prototipe

- Login memakai email + PIN 6 angka (dikunci 15 menit setelah 5 kali salah). Untuk penggunaan jangka panjang,
  pertimbangkan login dengan akun Google.
- Semua permintaan dijalankan atas nama akun Google pemilik skrip; Apps Script membatasi ±30 permintaan bersamaan,
  cukup untuk 50 pengguna.
- Foto diperkecil otomatis (maks. 1280 px, ±180 KB) sebelum diunggah agar hemat kuota.
- **Dokumen final** (PDF, Word .docx, Excel .xlsx) hanya diunggah dan dihapus oleh **admin klaster / admin utama**: Info kegiatan → *Dokumen final* → **Unggah dokumen final**, atau 📎 → *Dokumen final*. Anggota tetap bisa mengirim foto bukti. Ukuran setiap dokumen tercatat; total per klaster terlihat di **Rekap → Dokumen final bulan ini**.
- Dokumen PDF, Word (.docx), dan Excel (.xlsx): maksimal **10 MB per berkas** (disarankan < 5 MB). Format lama .doc/.xls tidak diterima — simpan ulang sebagai .docx/.xlsx atau PDF. Word yang berisi banyak gambar sebaiknya disimpan sebagai PDF.
- Jika dua orang mengubah kolom yang sama pada kartu yang sama saat offline, perubahan yang terkirim terakhir yang dipakai.
