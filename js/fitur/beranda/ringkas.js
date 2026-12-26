// Ringkasan satu klaster untuk Kepala Puskesmas: kegiatan (aktif, terlambat, macet, menunggu persetujuan) + nilai PKP.
import { klasterPapan } from '../../inti/izin.js';
import { indikatorKartu, urutkan } from '../../inti/kartu.js';
import { warnaKlaster } from '../../inti/pantau.js';
import { fmtNilai, idIndikator, PERIODE } from '../kinerja/hitung.js';
import { adaIsian, ambang, indeksPeriode, indikatorK, nilaiKlaster, ringkasIndikator } from '../kinerja/pkp.js';
import { hariIni, kartuPapan, penanda, semuaKartu, statPapan } from '../papan/pilih.js';
import { ui } from '../../ui/konteks.js';

const AKTIF = new Set(['belum', 'berjalan', 'diperiksa']);
const KATEGORI = { baik: 'Baik', cukup: 'Cukup', kurang: 'Kurang' };

/** Klaster ini sudah punya isian PKP tahun berjalan? (tanpa isian, nilai 0 bukan berarti Kurang) */
const adaIsianPkp = k => indikatorK(k).some(it => adaIsian(idIndikator(ui.tahun, it)));

/** Indikator PKP berkategori Kurang yang belum didukung satu pun kegiatan aktif. */
function kurangTanpaKegiatan(k) {
  const didukung = new Set(semuaKartu().filter(c => AKTIF.has(c.status)).flatMap(indikatorKartu));
  return indikatorK(k).map(it => ({ id: idIndikator(ui.tahun, it) })).map(o => ({ ...o, x: ringkasIndikator(o.id) }))
    .filter(o => o.x && o.x.kategori === 'kurang' && !didukung.has(o.id)).sort((a, z) => a.x.nilai - z.x.nilai);
}

export function ringkasKlaster(b) {
  const k = klasterPapan(b), hari = hariIni();
  const semua = kartuPapan(b.id);
  const aktif = semua.filter(c => AKTIF.has(c.status) && c.pj_id); // kegiatan tanpa PJ belum menjadi tugas siapa pun
  const telat = urutkan(aktif.filter(c => penanda(c).telat), hari);
  const macet = urutkan(aktif.filter(c => penanda(c).macet && !penanda(c).telat), hari);
  const diperiksa = urutkan(semua.filter(c => c.status === 'diperiksa'), hari);
  const s = k === 1 ? 1 : 2, i = indeksPeriode();
  const nilai = nilaiKlaster(k, i);
  const kategori = adaIsianPkp(k) ? ambang(s, nilai) : '';
  const w = warnaKlaster({ kategori, aktif: aktif.length, telat: telat.length, macet: macet.length });
  return {
    b, k, s, nilai, kategori, aktif, telat, macet, diperiksa, bulan: statPapan(b.id), ...w, tanpaKegiatan: kurangTanpaKegiatan(k),
    teksPkp: kategori ? `${fmtNilai(s, nilai)} · ${KATEGORI[kategori]}` : 'PKP belum diisi',
    periode: PERIODE[i].label,
  };
}
