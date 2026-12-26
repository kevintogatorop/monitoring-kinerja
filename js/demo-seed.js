// Data contoh untuk mode demo. Nama pegawai dan semua angka fiktif.
import { INDIKATOR, idIndikator } from './hitung.js';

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
  return { users, boards, members, indikator, verifikasi: [], profil: [], notes, bukti: [], sessions: [] };
}
