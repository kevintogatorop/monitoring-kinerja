// Aturan kartu kegiatan (papan kerja): status, siapa boleh memindah, penanda terlambat/macet, checklist.
// Tanpa DOM. Aturan yang sama ditiru di Code.gs (cekPindah_) — ubah keduanya bersamaan.
import { boardRole } from './izin.js';

// Nilai status memakai nilai lama dari versi RPK (belum/berjalan/selesai/tidak) agar kartu RPK lama tetap terbaca.
export const STATUS = [
  { key: 'belum', label: 'Rencana', short: 'Rencana', color: '#64748b', icon: 'clock' },
  { key: 'berjalan', label: 'Dikerjakan', short: 'Dikerjakan', color: '#d97706', icon: 'play' },
  { key: 'diperiksa', label: 'Perlu Diperiksa', short: 'Diperiksa', color: '#2563eb', icon: 'eye' },
  { key: 'selesai', label: 'Selesai', short: 'Selesai', color: '#00753B', icon: 'check' },
];
export const STATUS_KEY = Object.fromEntries(STATUS.map(s => [s.key, s]));
// 'tidak' (tidak terlaksana) hanya ada di kartu RPK lama; ditampilkan di kolom Selesai.
export const kolomStatus = st => (st === 'tidak' ? 'selesai' : STATUS_KEY[st] ? st : 'belum');
export const labelStatus = st => (st === 'tidak' ? 'Tidak terlaksana' : (STATUS_KEY[st] || STATUS[0]).label);
export const MACET_HARI = 14;
export const isKartuId = id => /^k_/.test(String(id || ''));

/** Peran seseorang pada satu kartu: 'admin' (koordinator/Kapus), 'pj', 'anggota', 'pengamat', atau null. */
export function peranKartu(me, card, members) {
  if (!me || !card) return null;
  const r = boardRole(me, card.board_id, members);
  if (r === 'admin') return 'admin';
  if (r && r !== 'pengamat' && card.pj_id === me.id) return 'pj';
  return r;
}

/**
 * Tombol besar yang tampil di kartu, sesuai peran dan status. `alasan`: perlu alasan; `bukti`: perlu ≥1 bukti.
 * Urutan = urutan tampil; yang pertama tombol utama.
 */
export function aksiKartu(peran, card) {
  const bisaKerja = peran === 'admin' || peran === 'pj';
  switch (card.status) {
    case 'belum': return bisaKerja ? [{ ke: 'berjalan', label: 'Mulai kerjakan', icon: 'play' }] : [];
    case 'berjalan': return bisaKerja ? [{ ke: 'diperiksa', label: card.kembali === 'ya' ? 'Lapor ulang' : 'Lapor selesai', icon: 'send', bukti: true }] : [];
    case 'diperiksa': return peran === 'admin' ? [{ ke: 'selesai', label: 'Setujui', icon: 'check' }, { ke: 'berjalan', label: 'Kembalikan', icon: 'back', alasan: true }] : [];
    case 'selesai': case 'tidak': return peran === 'admin' ? [{ ke: 'berjalan', label: 'Buka lagi', icon: 'refresh', alasan: true }] : [];
    default: return [];
  }
}

/**
 * Periksa perpindahan status. Mengembalikan pesan galat, atau '' bila boleh.
 * Admin boleh memindah ke mana saja (geser di papan); PJ hanya mengikuti alur tombolnya.
 */
export function cekPindah(peran, card, ke, { alasan = '', jumlahBukti = 0 } = {}) {
  if (!STATUS_KEY[ke] && ke !== 'tidak') return 'Status tidak dikenal';
  if (ke === card.status) return '';
  const lewatTombol = aksiKartu(peran, card).find(a => a.ke === ke);
  if (peran !== 'admin' && !lewatTombol) return peran === 'pj' ? 'Langkah ini dilakukan koordinator klaster' : 'Hanya penanggung jawab atau koordinator yang bisa mengubah status';
  if (ke === 'diperiksa' && !jumlahBukti) return 'Kirim minimal 1 foto atau dokumen bukti sebelum lapor selesai';
  if (lewatTombol && lewatTombol.alasan && !String(alasan).trim()) return 'Tulis alasannya agar penanggung jawab tahu yang perlu diperbaiki';
  return '';
}

/** Terapkan status baru ke kartu (dipakai klien & demo; Code.gs meniru). Penanda 'kembali' = dikembalikan/dibuka lagi. */
export function gantiStatus(c, ke) {
  const dari = c.status;
  c.status = ke;
  if (ke === 'berjalan' && (dari === 'diperiksa' || dari === 'selesai' || dari === 'tidak')) c.kembali = 'ya';
  else if (ke !== 'berjalan') c.kembali = '';
}

/** Teks catatan aktivitas untuk perpindahan status (disimpan di linimasa kartu). */
export function teksPindah(dari, ke, alasan) {
  if (dari === 'diperiksa' && ke === 'berjalan') return `mengembalikan untuk diperbaiki: ${alasan}`;
  if ((dari === 'selesai' || dari === 'tidak') && ke === 'berjalan') return `membuka lagi: ${alasan}`;
  if (ke === 'berjalan' && dari === 'belum') return 'mulai mengerjakan';
  if (ke === 'diperiksa') return 'melaporkan selesai, menunggu diperiksa';
  if (ke === 'selesai') return dari === 'diperiksa' ? 'menyetujui ✓' : 'memindahkan ke Selesai';
  return `memindahkan ke ${labelStatus(ke)}${alasan ? `: ${alasan}` : ''}`;
}

/* ---------- Indikator PKP terkait: daftar id 'p_<tahun>_<klaster>_<baris>' dipisah koma ---------- */

export const indikatorKartu = c => String((c && c.indikator) || '').split(',').map(x => x.trim()).filter(Boolean);
export const MAKS_INDIKATOR = 10;

/* ---------- Checklist: JSON [{id, t, ok}] ---------- */

export function bacaChecklist(json) {
  try {
    const a = JSON.parse(json || '[]');
    return Array.isArray(a) ? a.filter(x => x && x.id && x.t).map(x => ({ id: String(x.id), t: String(x.t), ok: !!x.ok })) : [];
  } catch { return []; }
}
export const tulisChecklist = list => JSON.stringify(list.map(({ id, t, ok }) => ({ id, t, ok: !!ok })));
export function progres(card) {
  const l = bacaChecklist(card.checklist);
  return { selesai: l.filter(x => x.ok).length, total: l.length };
}

/* ---------- Penanda ---------- */

const selesai = c => c.status === 'selesai' || c.status === 'tidak';
/** Tenggat lewat dan belum selesai. `hariIni` = 'yyyy-MM-dd'. */
export const terlambat = (c, hariIni) => !!c.tgl_target && c.tgl_target < hariIni && !selesai(c);
/** Sedang dikerjakan/diperiksa tetapi tidak ada kabar selama MACET_HARI hari. `terakhir` = waktu ISO aktivitas terakhir. */
export function macet(c, terakhir, sekarang = Date.now()) {
  if (c.status !== 'berjalan' && c.status !== 'diperiksa') return false;
  const t = Date.parse(terakhir || c.diubah || c.dibuat || '');
  return !Number.isNaN(t) && sekarang - t > MACET_HARI * 864e5;
}
/** Bulan kartu ('yyyy-MM'): dari tenggat, cadangannya kolom periode (kartu RPK lama). */
export const bulanKartu = c => (c.tgl_target || c.periode || '').slice(0, 7);

/** Urutan dalam daftar: terlambat dulu, lalu dikembalikan, lalu tenggat terdekat, lalu urutan manual. */
export function urutkan(list, hariIni) {
  const k = c => [terlambat(c, hariIni) ? 0 : 1, c.kembali === 'ya' ? 0 : 1, c.tgl_target || '9999', Number(c.urutan || 0)];
  return [...list].sort((a, z) => { const x = k(a), y = k(z); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1; return 0; });
}
