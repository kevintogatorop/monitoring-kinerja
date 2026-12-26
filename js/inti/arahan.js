// Arahan & tanda dibaca. Tanpa DOM.
// Arahan = catatan bertipe 'arahan' pada kegiatan ('k_...') atau ruang arahan klaster ('a_<klaster>').
// Tanda "Siap, dimengerti" = catatan bertipe 'dibaca' yang isinya id arahan yang dibaca.

export const TIPE_CATATAN = ['komentar', 'arahan', 'dibaca'];
export const idArahanKlaster = k => `a_${k}`;
export const isArahanKlaster = id => /^a_[1-5]$/.test(String(id || ''));

const urutWaktu = (a, z) => (a.waktu || '').localeCompare(z.waktu || '');

/** Semua arahan pada satu ruang (kegiatan atau klaster), lama → baru. */
export const daftarArahan = (notes, ruang) => notes.filter(n => n.kartu_id === ruang && n.tipe === 'arahan').sort(urutWaktu);
/** Arahan terbaru pada satu ruang, atau null. */
export const arahanTerakhir = (notes, ruang) => daftarArahan(notes, ruang).pop() || null;
/** Tanda dibaca untuk satu arahan (satu per orang, yang pertama dipakai). */
export function pembaca(notes, arahan) {
  const sudah = new Map();
  for (const n of notes) if (n.tipe === 'dibaca' && n.isi === arahan.id && n.kartu_id === arahan.kartu_id && !sudah.has(n.user_id)) sudah.set(n.user_id, n.waktu);
  return sudah;
}
export const sudahDibaca = (notes, arahan, uid) => arahan.user_id === uid || pembaca(notes, arahan).has(uid);

/**
 * Jumlah kabar baru dari orang lain sejak terakhir dibuka.
 * @param {{user_id:string, waktu:string}[]} items catatan + bukti satu ruang
 * @param {string} terakhir waktu ISO terakhir dibuka ('' = belum pernah)
 */
export const hitungBaru = (items, terakhir, uid) => items.filter(x => x.user_id !== uid && (x.waktu || '') > (terakhir || '')).length;

/** Kegiatan bertenggat dalam `hari` hari ke depan (termasuk hari ini), belum selesai. */
export function tenggatDekat(c, hariIni, hari = 3) {
  if (!c.tgl_target || !['belum', 'berjalan'].includes(c.status)) return false;
  const n = Math.round((Date.parse(c.tgl_target) - Date.parse(hariIni)) / 864e5);
  return n >= 0 && n <= hari;
}

/** Teks pengingat untuk dikirim lewat WhatsApp. */
export function teksPengingat({ nama, judul, tenggat, telat, tautan }) {
  const sapa = nama ? `Halo ${nama}, ` : 'Halo, ';
  const inti = telat ? `kegiatan "${judul}" sudah lewat tenggat (${tenggat}).` : `kegiatan "${judul}" bertenggat ${tenggat}.`;
  return `${sapa}${inti} Mohon laporkan kemajuannya di aplikasi: ${tautan}`;
}
