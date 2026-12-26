// Aturan pemantauan untuk Kepala Puskesmas: warna ubin klaster dan beban kerja penanggung jawab. Tanpa DOM.

/**
 * Warna kesehatan satu klaster.
 * merah  = PKP Kurang, atau ≥3 kegiatan terlambat, atau ≥30% kegiatan aktif terlambat/macet
 * kuning = PKP Cukup, atau ada yang terlambat/macet
 * hijau  = selain itu; abu-abu = belum ada kegiatan maupun nilai PKP
 * @param {{ kategori?: 'baik'|'cukup'|'kurang'|'', aktif: number, telat: number, macet: number }} s
 * @returns {{ warna: 'merah'|'kuning'|'hijau'|'abu', alasan: string[] }}
 */
export function warnaKlaster({ kategori = '', aktif = 0, telat = 0, macet = 0 }) {
  const alasan = [];
  if (kategori === 'kurang') alasan.push('PKP Kurang');
  if (kategori === 'cukup') alasan.push('PKP Cukup');
  if (telat) alasan.push(`${telat} terlambat`);
  if (macet) alasan.push(`${macet} macet`);
  const merah = kategori === 'kurang' || telat >= 3 || (aktif > 0 && (telat + macet) / aktif >= 0.3);
  const kuning = kategori === 'cukup' || telat > 0 || macet > 0;
  const warna = merah ? 'merah' : kuning ? 'kuning' : !kategori && !aktif ? 'abu' : 'hijau';
  return { warna, alasan };
}

/**
 * Beban kerja per penanggung jawab dari kegiatan yang belum selesai.
 * @param {Array} cards kegiatan (tanpa arsip)
 * @param {(c) => { telat: boolean, macet: boolean }} penanda
 * @returns {Array<{ pj: string, aktif: number, telat: number, macet: number, diperiksa: number }>} urut: terlambat terbanyak, lalu aktif terbanyak
 */
export function bebanKerja(cards, penanda) {
  const m = new Map();
  for (const c of cards) {
    if (!c.pj_id || !['belum', 'berjalan', 'diperiksa'].includes(c.status)) continue;
    const x = m.get(c.pj_id) || { pj: c.pj_id, aktif: 0, telat: 0, macet: 0, diperiksa: 0 };
    const f = penanda(c);
    x.aktif++;
    if (f.telat) x.telat++;
    if (f.macet) x.macet++;
    if (c.status === 'diperiksa') x.diperiksa++;
    m.set(c.pj_id, x);
  }
  return [...m.values()].sort((a, z) => z.telat - a.telat || z.macet - a.macet || z.aktif - a.aktif);
}
