// Data contoh untuk mode demo. Nama pegawai dan semua angka fiktif.
import { INDIKATOR, idIndikator } from '../fitur/kinerja/hitung.js';

export function demoSeed() {
  const now = new Date().toISOString();

  const users = [
    ['u_kapus', 'dr. Ratna Sari', 'kapus@demo.id', 'Kepala Puskesmas', 'admin'],
    ['u_tu', 'Agus Santoso', 'tu@demo.id', 'Kasubag TU', 'anggota'],
    ['u_bikor', 'Siti Aminah', 'bidan@demo.id', 'Bidan Koordinator', 'anggota'],
    ['u_gizi', 'Dewi Lestari', 'gizi@demo.id', 'Petugas Gizi', 'anggota'],
    ['u_imun', 'Rina Kusuma', 'imunisasi@demo.id', 'Programer Imunisasi', 'anggota'],
    ['u_promkes', 'Budi Prasetyo', 'promkes@demo.id', 'Petugas Promkes', 'anggota'],
    ['u_ptm', 'Nur Hidayah', 'ptm@demo.id', 'Programer PTM & Lansia', 'anggota'],
    ['u_kesling', 'Hendra Wijaya', 'kesling@demo.id', 'Sanitarian', 'anggota'],
    ['u_p2', 'Yuni Astuti', 'p2@demo.id', 'Programer TB & HIV', 'anggota'],
    ['u_dinkes', 'Tim Monev Dinkes', 'dinkes@demo.id', 'Pengamat (Dinas Kesehatan)', 'pengamat'],
  ].map(([id, nama, email, jabatan, peran]) => ({ id, nama, email, jabatan, peran, aktif: 'ya', dibuat: now }));

  const boards = [
    ['b1', 'Klaster 1 - Manajemen', 'Manajemen inti, SDM, mutu, pemberdayaan masyarakat', '#00753B'],
    ['b2', 'Klaster 2 - Ibu dan Anak', 'KIA, gizi, imunisasi, kesehatan remaja', '#db2777'],
    ['b3', 'Klaster 3 - Usia Dewasa dan Lansia', 'PTM, lansia, KB, promkes, kesehatan kerja', '#0e7490'],
    ['b4', 'Klaster 4 - Penanggulangan Penyakit Menular', 'Surveilans, TB, HIV, kesehatan lingkungan', '#ea580c'],
    ['b5', 'Klaster 5 - Lintas Klaster', 'Farmasi, laboratorium, gawat darurat', '#7c3aed'],
  ].map(([id, nama, deskripsi, warna], i) => ({ id, nama, deskripsi, warna, urutan: String(i + 1), arsip: '', dibuat: now }));

  const members = [];
  const mem = (b, u, peran) => members.push({ id: `m_${b}_${u}`, board_id: b, user_id: u, peran });
  mem('b1', 'u_tu', 'admin'); mem('b1', 'u_promkes', 'anggota'); mem('b1', 'u_dinkes', 'pengamat');
  mem('b2', 'u_bikor', 'admin'); mem('b2', 'u_gizi', 'anggota'); mem('b2', 'u_imun', 'anggota'); mem('b2', 'u_dinkes', 'pengamat');
  mem('b3', 'u_ptm', 'admin'); mem('b3', 'u_promkes', 'anggota'); mem('b3', 'u_bikor', 'anggota'); mem('b3', 'u_dinkes', 'pengamat');
  mem('b4', 'u_kesling', 'admin'); mem('b4', 'u_p2', 'anggota'); mem('b4', 'u_dinkes', 'pengamat');
  mem('b5', 'u_tu', 'admin');

  // Isian contoh: Januari sampai bulan lalu, sekitar 85% indikator (angka acak yang selalu sama).
  const d = new Date();
  const tahun = Math.max(2026, d.getFullYear());
  const sampai = d.getFullYear() < 2026 ? 6 : d.getMonth();
  let seed = 11;
  const acak = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const indikator = [];
  for (const it of INDIKATOR) {
    if (acak() > 0.85) continue;
    const row = { id: idIndikator(tahun, it), diubah: now, diubah_oleh: 'u_kapus' };
    const mutu = 0.6 + acak() * 0.5;
    const sasaran = it.r === 234 ? 1 : Math.round(30 + acak() * 900);
    if (it.s === 2) row.sasaran = String(sasaran);
    for (let b = 1; b <= sampai; b++) {
      if (it.s === 1) row[`b${b}`] = String([4, 7, 7, 10][Math.min(3, Math.floor(acak() * mutu * 4))]);
      else row[`b${b}`] = String(it.r === 234 ? 1 : Math.round(sasaran * (it.target ?? it.j) * mutu * (0.7 + acak() * 0.6) / 12));
    }
    indikator.push(row);
  }
  const satu = idIndikator(tahun, INDIKATOR[3]);
  const notes = [
    { id: 'n_d1', kartu_id: satu, user_id: 'u_kapus', tipe: 'komentar', isi: 'Mohon notulen lokmin bulan ini segera dilampirkan.', waktu: now },
    { id: 'n_d2', kartu_id: satu, user_id: 'u_tu', tipe: 'komentar', isi: 'Siap, daftar hadir sedang dipindai.', waktu: now },
  ];
  const { cards, notes: catatanKartu } = kartuContoh(d);
  // contoh tautan kegiatan ↔ indikator PKP (Tahap 4)
  const indK2 = INDIKATOR.filter(it => it.klaster === 2).slice(0, 2).map(it => idIndikator(tahun, it));
  cards.find(c => c.id === 'k_d01').indikator = indK2.join(',');
  cards.find(c => c.id === 'k_d04').indikator = indK2[1];
  return { users, boards, members, indikator, verifikasi: [], profil: [], notes: [...notes, ...catatanKartu], bukti: [], cards, sessions: [] };
}

// Kegiatan contoh di papan kerja: tenggat dihitung dari hari ini agar selalu ada yang terlambat, macet, dan menunggu diperiksa.
function kartuContoh(hariIni) {
  const tgl = n => { const x = new Date(hariIni); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
  const lalu = n => new Date(hariIni.getTime() - n * 864e5).toISOString();
  const cek = (...t) => JSON.stringify(t.map((x, i) => ({ id: String(i + 1), t: x.replace(/^\*/, ''), ok: x.startsWith('*') })));
  const data = [
    // [id, papan, judul, pj, status, tenggat (hari dari sekarang), checklist, diubah (hari lalu), lain]
    ['k_d01', 'b2', 'Kelas ibu hamil Desa Sukamaju', 'u_bikor', 'berjalan', 5, cek('*Undangan kader', '*Materi & lembar balik', 'Pelaksanaan', 'Daftar hadir & foto'), 1],
    ['k_d02', 'b2', 'Pemberian PMT balita gizi kurang', 'u_gizi', 'berjalan', -3, cek('*Data sasaran', 'Distribusi PMT', 'Laporan'), 2],
    ['k_d03', 'b2', 'Sweeping imunisasi dasar lengkap', 'u_imun', 'belum', 10, cek('Data anak belum imunisasi', 'Jadwal dengan bidan desa'), 3],
    ['k_d04', 'b2', 'Validasi data stunting bulanan', 'u_gizi', 'diperiksa', 2, cek('*Rekap posyandu', '*Entri e-PPGBM'), 0],
    ['k_d05', 'b2', 'Posyandu remaja SMPN 1', 'u_imun', 'berjalan', 12, cek('*Koordinasi sekolah', 'Pemeriksaan Hb'), 20],
    ['k_d06', 'b2', 'Pelacakan bumil risiko tinggi', 'u_bikor', 'selesai', -6, cek('*Kunjungan rumah', '*Rujukan'), 6],
    ['k_d07', 'b3', 'Skrining PTM di Posbindu', 'u_ptm', 'berjalan', 7, cek('*Alat & BMHP', 'Pelaksanaan', 'Input ASIK'), 1],
    ['k_d08', 'b3', 'Senam lansia rutin', 'u_promkes', 'belum', 4, '', 2],
    ['k_d09', 'b4', 'Investigasi kontak TB', 'u_p2', 'berjalan', -1, cek('*Daftar kontak serumah', 'Kunjungan', 'Rujuk pemeriksaan'), 3],
    ['k_d10', 'b4', 'Inspeksi kesehatan lingkungan TPP', 'u_kesling', 'belum', 15, '', 1],
    ['k_d11', 'b1', 'Lokakarya mini bulanan', 'u_tu', 'diperiksa', 0, cek('*Undangan', '*Notulen'), 0],
    ['k_d12', 'b1', 'Pemutakhiran data ASPAK', 'u_tu', 'berjalan', 20, cek('Inventaris alat', 'Entri ASPAK'), 25],
    ['k_d13', 'b2', 'Penyuluhan ASI eksklusif', '', 'belum', 18, '', 1],
  ];
  const cards = data.map(([id, b, judul, pj, status, n, checklist, diubah], i) => ({
    id, board_id: b, judul, pj_id: pj, status, tgl_mulai: tgl(n - 14), tgl_target: tgl(n), periode: tgl(n).slice(0, 7), checklist,
    urutan: String((i + 1) * 1000), arsip: '', kembali: '', dibuat: lalu(30), dibuat_oleh: 'u_kapus', diubah: lalu(diubah), diubah_oleh: pj || 'u_kapus',
  }));
  cards.find(c => c.id === 'k_d02').kembali = 'ya';
  const n = (id, kartu, user, tipe, isi, hari) => ({ id, kartu_id: kartu, user_id: user, tipe, isi, waktu: lalu(hari) });
  const notes = [
    n('n_k1', 'k_d01', 'u_bikor', 'aktivitas', 'mulai mengerjakan', 3),
    n('n_k2', 'k_d01', 'u_kapus', 'arahan', 'Libatkan kader desa, ya. Target minimal 15 ibu hamil.', 2),
    n('n_k3', 'k_d01', 'u_bikor', 'komentar', 'Siap Bu, undangan sudah disebar lewat kader.', 1),
    n('n_k4', 'k_d02', 'u_gizi', 'aktivitas', 'melaporkan selesai, menunggu diperiksa', 4),
    n('n_k5', 'k_d02', 'u_bikor', 'aktivitas', 'mengembalikan untuk diperbaiki: Foto distribusi belum ada, mohon dilengkapi.', 2),
    n('n_k6', 'k_d04', 'u_gizi', 'aktivitas', 'melaporkan selesai, menunggu diperiksa', 0),
    n('n_k7', 'k_d11', 'u_tu', 'aktivitas', 'melaporkan selesai, menunggu diperiksa', 0),
    // arahan Kapus untuk seluruh Klaster 2; satu anggota sudah menjawab "Siap"
    n('n_a1', 'a_2', 'u_kapus', 'arahan', 'Mulai bulan ini setiap kegiatan wajib melampirkan foto dan daftar hadir sebelum lapor selesai. Terima kasih.', 1),
    n('n_a2', 'a_2', 'u_imun', 'dibaca', 'n_a1', 1),
  ];
  return { cards, notes };
}
