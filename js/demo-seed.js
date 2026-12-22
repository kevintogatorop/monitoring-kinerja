// Data contoh untuk mode demo. Kegiatan diambil dari contoh RPK; nama pegawai fiktif.

function period(offset) {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
function day(p, dd) { return `${p}-${String(dd).padStart(2, '0')}`; }

export function demoSeed() {
  const now = new Date().toISOString();
  const P0 = period(0), P1 = period(-1), P2 = period(-2);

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

  const cards = [];
  let n = 0;
  const card = (board_id, periode, judul, f = {}) => {
    n++;
    cards.push({
      id: `k_demo${n}`, board_id, periode, judul, jenis_upaya: '', tujuan: '', sasaran: '', target: '', pj: '',
      anggota: '', tgl_mulai: '', tgl_target: '', waktu: '', kebutuhan_sd: '', rincian_anggaran: '', sumber_anggaran: '',
      lintas_sektor: '', indikator_output: '', indikator_outcome: '', status: 'belum', progres: '0', alasan: '',
      rencana: '', tgl_target_baru: '', urutan: String(n * 1000), arsip: '', dibuat_oleh: 'u_kapus', dibuat: now,
      diubah_oleh: 'u_kapus', diubah: now, ...f,
    });
  };

  const lokmin = {
    jenis_upaya: 'Manajemen Inti Puskesmas',
    tujuan: 'Pelaksanaan monitoring dan evaluasi program serta operasional puskesmas',
    sasaran: '66 Pegawai PKM (12 kali)', target: '66 Pegawai PKM (12 kali)', pj: 'Kepala Puskesmas dan Kasubag TU',
    waktu: 'Januari-Desember', kebutuhan_sd: 'Man: seluruh pegawai; Metode: lokakarya, audiovisual; Material: LCD',
    rincian_anggaran: 'Konsumsi 66 orang x 12 bulan x Rp 40.000 = Rp 31.680.000', sumber_anggaran: 'BOK',
    lintas_sektor: 'Pihak ketiga (katering)', indikator_output: 'Terlaksananya Lokakarya Mini Bulanan',
    indikator_outcome: 'Penilaian cakupan indikator mutu manajemen', anggota: 'u_tu',
  };
  // Klaster 1
  card('b1', P2, 'Lokakarya Mini Bulanan Puskesmas', { ...lokmin, status: 'selesai', progres: '100', tgl_target: day(P2, 8) });
  card('b1', P1, 'Lokakarya Mini Bulanan Puskesmas', { ...lokmin, status: 'selesai', progres: '100', tgl_target: day(P1, 8) });
  card('b1', P0, 'Lokakarya Mini Bulanan Puskesmas', { ...lokmin, status: 'berjalan', progres: '60', tgl_target: day(P0, 10) });
  card('b1', P0, 'Lokakarya Mini Tri Bulanan Lintas Sektor', {
    jenis_upaya: 'Manajemen Inti Puskesmas', status: 'tidak', progres: '20', tgl_target: day(P0, 5),
    tujuan: 'Menumbuhkan semangat kerja sama antarsektor dalam pembangunan kesehatan',
    sasaran: '21 kepala desa, 10 kepala instansi, TU, bidan dan programer', pj: 'Kepala Puskesmas dan TU',
    waktu: 'Tiap 3 bulan (Feb, Mei, Agu, Nov)', sumber_anggaran: 'BOK',
    rincian_anggaran: 'Konsumsi 45 org x 4 keg x Rp 40.000 = Rp 7.200.000; transport LS 21 org x 4 x Rp 50.000 = Rp 4.200.000',
    lintas_sektor: 'Dinkes, Kecamatan, Kelurahan, KUA, Dikpora, Koramil, PLKB',
    indikator_output: 'Terlaksananya Lokmin Tribulanan Lintas Sektor',
    alasan: 'Bentrok dengan agenda Musrenbang kecamatan; camat tidak bisa hadir.',
    rencana: 'Dijadwalkan ulang bersama Sekcam; undangan dikirim ulang minggu depan.', tgl_target_baru: day(P0, 22),
    anggota: 'u_tu,u_kapus',
  });
  card('b1', P0, 'Penyusunan Perencanaan Puskesmas (RUK/RPK)', {
    jenis_upaya: 'Manajemen Inti Puskesmas', status: 'belum', tgl_target: day(P0, 28), pj: 'Kepala Puskesmas',
    sasaran: '1 dokumen', target: '1 dokumen', sumber_anggaran: 'BLUD', rincian_anggaran: 'ATK Rp 200.000; fotokopi + jilid Rp 100.000',
    lintas_sektor: 'Lintas program dan lintas sektor', indikator_output: 'Dokumen perencanaan Puskesmas (RUK/RPK)', anggota: 'u_tu',
  });
  card('b1', P0, 'Musrenbang Tingkat Kelurahan', {
    jenis_upaya: 'Manajemen Pemberdayaan Masyarakat', status: 'selesai', progres: '100', tgl_target: day(P0, 3),
    sasaran: '21 kelurahan', pj: 'Petugas Promkes', sumber_anggaran: 'APBD (anggaran kelurahan)',
    lintas_sektor: 'Stakeholder kelurahan', anggota: 'u_promkes',
  });
  // Klaster 2
  card('b2', P0, 'Pelaksanaan Imunisasi Rutin', {
    jenis_upaya: 'Imunisasi', status: 'berjalan', progres: '75', tgl_target: day(P0, 30), pj: 'Programer imunisasi',
    tujuan: 'Semua sasaran terhindar dari PD3I', sasaran: '21 desa', waktu: 'Januari-Desember', lintas_sektor: 'Kader',
    indikator_output: 'Laporan bulanan imunisasi', anggota: 'u_imun',
  });
  card('b2', P0, 'Pemantauan, Pencatatan dan Pelaporan Tumbuh Kembang Balita', {
    jenis_upaya: 'Gizi', status: 'berjalan', progres: '40', tgl_target: day(P0, 25), pj: 'Petugas Gizi',
    tujuan: 'Memantau status gizi bayi dan balita; masalah gizi terpantau dan ditindaklanjuti', sasaran: 'Bayi dan balita',
    target: '95%', waktu: '1x/bulan', anggota: 'u_gizi',
  });
  card('b2', P0, 'Distribusi Tablet Fe Ibu Hamil', {
    jenis_upaya: 'Gizi', status: 'selesai', progres: '100', tgl_target: day(P0, 12), pj: 'Petugas Gizi',
    tujuan: 'Menanggulangi masalah anemia gizi besi', sasaran: 'Ibu hamil', target: '100%', waktu: 'Tiap bulan', anggota: 'u_gizi',
  });
  card('b2', P0, 'Pemeriksaan HB Remaja Putri', {
    jenis_upaya: 'Kesehatan Remaja (PKPR)', status: 'tidak', progres: '0', tgl_target: day(P0, 9), pj: 'Programer PKPR',
    tujuan: 'Mengetahui kasus anemia pada remaja', sasaran: 'Semua remaja putri', lintas_sektor: 'Sekolah',
    kebutuhan_sd: 'Alat cek HB, stik HB', alasan: 'Stok stik HB habis, pengadaan belum datang.', rencana: '', anggota: 'u_bikor',
  });
  card('b2', P0, 'Evaluasi Kegiatan Kesga', {
    jenis_upaya: 'Kesehatan Keluarga', status: 'belum', tgl_target: day(P0, 27), pj: 'Bidan Koordinator',
    sasaran: '31 bidan', sumber_anggaran: 'BLUD', waktu: 'Juni, Desember', anggota: 'u_bikor',
  });
  card('b2', P1, 'Distribusi Kapsul Vitamin A', {
    jenis_upaya: 'Gizi', status: 'selesai', progres: '100', tgl_target: day(P1, 20), pj: 'Petugas Gizi',
    tujuan: 'Menanggulangi masalah KVA', sasaran: 'Bayi 6 bulan - 5 tahun, bufas', target: '100%', anggota: 'u_gizi',
  });
  // Klaster 3
  card('b3', P0, 'Posyandu Lansia', {
    jenis_upaya: 'Lansia', status: 'berjalan', progres: '50', tgl_target: day(P0, 26), pj: 'Programer Lansia',
    tujuan: 'Meningkatkan usia harapan hidup lansia', sasaran: 'Semua warga lansia', lintas_sektor: 'Pemdes', anggota: 'u_ptm',
  });
  card('b3', P0, 'Posbindu Karyawan', {
    jenis_upaya: 'Kesehatan Kerja', status: 'belum', tgl_target: day(P0, 18), pj: 'Programer PTM',
    tujuan: 'Deteksi dini faktor risiko PTM', sasaran: 'Usia produktif', target: '65 orang', sumber_anggaran: 'Swadaya', anggota: 'u_ptm',
  });
  card('b3', P0, 'Penyuluhan KB', {
    jenis_upaya: 'Keluarga Berencana', status: 'selesai', progres: '100', tgl_target: day(P0, 7), pj: 'Programer KB',
    tujuan: 'Meningkatkan pengetahuan PUS', sumber_anggaran: 'BOK', rincian_anggaran: 'Snack 35 orang x Rp 30.000',
    lintas_sektor: 'Pemdes', anggota: 'u_bikor',
  });
  card('b3', P0, 'Pendataan PHBS Rumah Tangga', {
    jenis_upaya: 'Promosi Kesehatan', status: 'berjalan', progres: '30', tgl_target: day(P0, 20), pj: 'Promkes',
    tujuan: 'Mengetahui strata PHBS rumah tangga', sasaran: 'Rumah tangga di 21 desa', sumber_anggaran: 'BLUD',
    lintas_sektor: 'Pemdes, kader', anggota: 'u_promkes',
  });
  // Klaster 4
  card('b4', P0, 'Inspeksi Kesehatan Lingkungan pada TFU', {
    jenis_upaya: 'Kesehatan Lingkungan', status: 'berjalan', progres: '45', tgl_target: day(P0, 24), pj: 'Sanitarian',
    tujuan: 'Terlaksananya pengawasan dan pembinaan kesling pada tempat fasilitas umum', anggota: 'u_kesling',
  });
  card('b4', P0, 'Entri Data di SITB', {
    jenis_upaya: 'TB', status: 'selesai', progres: '100', tgl_target: day(P0, 5), pj: 'Programer TB',
    tujuan: 'Pencatatan dan pelaporan suspek dan kasus TB', anggota: 'u_p2',
  });
  card('b4', P0, 'Pencatatan dan Pelaporan HIV-AIDS', {
    jenis_upaya: 'HIV-AIDS', status: 'belum', tgl_target: day(P0, 2), pj: 'Programer HIV',
    tujuan: 'Pemantauan dan evaluasi kegiatan HIV', sasaran: 'Populasi berisiko', anggota: 'u_p2',
  });
  card('b4', P1, 'Rekap Data dan Pelaporan Surveilans', {
    jenis_upaya: 'Surveilans dan P2', status: 'tidak', progres: '50', tgl_target: day(P1, 28), pj: 'Petugas Surveilans',
    alasan: 'Petugas surveilans cuti melahirkan.', rencana: 'Dirangkap sementara oleh programer TB; rekap dilengkapi bulan ini.',
    tgl_target_baru: day(P0, 15), anggota: 'u_p2',
  });

  const notes = [
    { id: 'n_d1', kartu_id: 'k_demo4', user_id: 'u_tu', tipe: 'komentar', isi: 'Sudah koordinasi dengan Sekcam, menunggu konfirmasi tanggal.', waktu: now },
    { id: 'n_d2', kartu_id: 'k_demo3', user_id: 'u_kapus', tipe: 'komentar', isi: 'Mohon materi capaian program disiapkan masing-masing PJ.', waktu: now },
  ];

  return { users, boards, members, cards, notes, bukti: [], sessions: [] };
}
