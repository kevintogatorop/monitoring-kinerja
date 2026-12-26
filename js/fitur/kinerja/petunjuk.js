// Petunjuk pengisian (tab CARA PENGISIAN file PKP).
import { CONTOH_VERIF } from './hitung.js';
import { esc } from '../../inti/format.js';
import { barTitle, backBtn, syncBtn, VIEWS } from '../../ui/kerangka.js';

VIEWS.petunjuk = {
  tab: 'kinerja',
  induk: () => '#/kinerja',
  bar: () => `${backBtn()}${barTitle('Petunjuk pengisian', 'Dari file PKP Dinas Kesehatan')}<div class="ab-actions">${syncBtn()}</div>`,
  body: () => `<div class="wrap petunjuk">
    <section class="card"><h3>Klaster 1 (Manajemen)</h3><ul><li>Pilih bulan di kanan atas, lalu beri nilai <b>0, 4, 7, atau 10</b> pada tiap indikator.</li><li>Arti tiap nilai tampil setelah nama indikator diketuk.</li><li>Nilai tribulan memakai isian terakhir sampai akhir tribulan itu. Indikator yang belum pernah diisi dihitung 0.</li></ul></section>
    <section class="card"><h3>Klaster 2, 3, 4, 5 (Pelayanan)</h3><ul><li>Admin klaster mengisi <b>total sasaran</b> setahun di awal tahun.</li><li>Anggota mengisi <b>pencapaian</b> tiap bulan. Tulis jumlah bulan itu saja, bukan akumulasi.</li><li>Target sasaran dan cakupan dihitung otomatis.</li><li>Untuk stunting, underweight, wasting, dan KB aktif, tulis jumlah keadaan bulan itu. Yang dipakai adalah isian terakhir, bukan penjumlahan.</li><li>Untuk stunting, merokok, dan penggunaan obat, makin rendah hasilnya makin baik nilainya.</li><li>Cakupan tribulan dibandingkan dengan seperempat target setahun, dan semester dengan separuhnya. Tribulan yang berjalan sesuai rencana bernilai 100%.</li></ul></section>
    <section class="card"><h3>Rekapitulasi</h3><p class="small">Terisi otomatis dari isian klaster. Tidak ada yang perlu diketik.</p></section>
    <section class="card"><h3>Verifikasi</h3><ul><li>Admin klaster wajib mengisi Analisa, Kesimpulan, Rencana Tindak Lanjut, dan Target Penyelesaian untuk semua baris klasternya, menyesuaikan Standar Akreditasi.</li><li>Contoh analisa: <i>${esc(CONTOH_VERIF.analisa)}</i></li><li>Contoh rencana: <i>${esc(CONTOH_VERIF.rtl)}</i></li></ul></section>
    <section class="card"><h3>Pengiriman laporan</h3><p class="small">Laporan PKP dikirim ke Dinas Kesehatan per tribulan, paling lambat <b>tanggal 5</b> bulan pertama tribulan berikutnya. Alamat pengiriman di file 2025: bit.ly/pelaporan-pkp2025. Tanyakan ke Dinkes bila alamat 2026 berbeda.</p></section></div>`,
};
