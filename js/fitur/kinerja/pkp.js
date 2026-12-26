// Data PKP satu tahun yang dipakai semua layar Kinerja: hitungan (memo), baris isian, ambang nilai.
import { fmtNilai, hitungTahun, idIndikator, indikatorDari, INDIKATOR, KELOMPOK, PERIODE, REKAP } from './hitung.js';
import { esc } from '../../inti/format.js';
import { AKSI, render } from '../../ui/kerangka.js';
import { D, peranK, profil, ui } from '../../ui/konteks.js';

// Hitungan satu tahun; dibuat ulang hanya bila data atau tahun berubah.
let memo = null;
export function H() {
  if (!memo || memo.tahun !== ui.tahun) {
    const rows = new Map(D().indikator.map(r => [r.id, r]));
    memo = { tahun: ui.tahun, rows, ...hitungTahun(ui.tahun, rows, profil().tipe) };
  }
  return memo;
}
export const barisOf = id => H().rows.get(id) || {};
// Indikator Rawat Inap tidak perlu diisi puskesmas non rawat inap (catatan di file Excel).
const RAWAT_INAP = new Set(['1_143', '1_144', '1_145', '5_231']);
const perluDiisi = it => profil().tipe !== '2' || !RAWAT_INAP.has(`${it.klaster}_${it.r}`);
export const indikatorK = k => INDIKATOR.filter(it => it.klaster === k && perluDiisi(it));
export const nilaiKelompok = g => (g.s === 1 ? H().k1[g.r][6] : H().k2[g.r][6]);
export const adaBulan = (id, b = ui.bulan) => !['', undefined].includes(barisOf(id)[`b${b}`]);

const kelompokKlaster = k => KELOMPOK.find(g => g.klaster === k && !g.kode && /^KLASTER/.test(g.nama));
/** Nilai PKP satu klaster pada periode ke-i (6 = tahunan). Klaster 1 = Cakupan Manajemen (skala 0-10), lainnya pecahan 0-1. */
export const nilaiKlaster = (k, i = 6) => (k === 1 ? H().manajemen[i] : H().k2[kelompokKlaster(k).r][i]);
export const indeksPeriode = () => Math.max(0, PERIODE.findIndex(p => p.key === ui.periode));

/** Ada isian bulanan untuk indikator ini? (tanpa isian, cakupan 0 bukan berarti Kurang) */
export const adaIsian = id => { const r = barisOf(id); return Object.keys(r).some(x => /^b\d+$/.test(x) && r[x] !== ''); };
/** Ringkasan satu indikator pada periode terpilih: nilai, kategori (kosong bila belum diisi), teks pendek. */
export function ringkasIndikator(id) {
  const x = indikatorDari(id);
  if (!x) return null;
  const h = H().ind.get(idIndikator(ui.tahun, x.it)) || H().ind.get(id);
  const v = h ? h.c[indeksPeriode()] : 0;
  const isi = adaIsian(idIndikator(ui.tahun, x.it));
  return { it: x.it, nilai: v, kategori: isi ? ambang(x.it.s, v) : '', teks: isi ? fmtNilai(x.it.s, v) : 'belum diisi' };
}

export const lupakanHitung = () => { memo = null; };
export const periodeChips = () => `<div class="chips" data-keep="chips">${PERIODE.map(p => `<button class="chip ${ui.periode === p.key ? 'on' : ''}" data-act="periode" data-k="${p.key}">${p.label}</button>`).join('')}</div>`;

export const ambang = (s, v) => (s === 1 ? (v > 8.4 ? 'baik' : v >= 5.5 ? 'cukup' : 'kurang') : (v > 0.9 ? 'baik' : v >= 0.81 ? 'cukup' : 'kurang'));
export const rekapSaya = () => REKAP.map((x, i) => ({ ...x, i, k: Number(x.kode[0]) })).filter(x => peranK(x.k));
export const kopCetak = judul => { const p = profil(); return `<div class="print-only print-head"><h1>${esc(judul)}</h1><p>Puskesmas ${esc(p.puskesmas)}${p.kecamatan ? ` · Kecamatan ${esc(p.kecamatan)}` : ''}${p.kabupaten ? ` · Kabupaten ${esc(p.kabupaten)}` : ''} · ${p.tipe === '2' ? 'Non Rawat Inap' : 'Rawat Inap'} · Tahun ${ui.tahun}</p></div>`; };

AKSI.periode = a => { ui.periode = a.dataset.k; render(true); };
AKSI.bulan = a => { ui.bulan = Number(a.dataset.b); render(true); };
