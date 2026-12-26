// Mesin hitung PKP dengan rumus Excel Dinkes yang SUDAH DIPERBAIKI (keputusan 26 Des 2026).
// katalog.js tetap memuat rumus asli file; perbaikannya ada di berkas ini dan sama dengan
// "PKP 2025 - rumus diperbaiki.xlsx". Daftar perbaikan: HANDOFF.md. Versi persis Excel asli: commit 9502f64.
import { KATALOG } from './katalog.js';

export const PERIODE = [
  { key: 't1', label: 'Tribulan I', short: 'Trib I', col: 'X', dari: 1, sampai: 3 },
  { key: 't2', label: 'Tribulan II', short: 'Trib II', col: 'Y', dari: 4, sampai: 6 },
  { key: 's1', label: 'Semester I', short: 'Sms I', col: 'Z', dari: 1, sampai: 6 },
  { key: 't3', label: 'Tribulan III', short: 'Trib III', col: 'AA', dari: 7, sampai: 9 },
  { key: 't4', label: 'Tribulan IV', short: 'Trib IV', col: 'AB', dari: 10, sampai: 12 },
  { key: 's2', label: 'Semester II', short: 'Sms II', col: 'AC', dari: 7, sampai: 12 },
  { key: 'th', label: 'Tahunan', short: 'Tahunan', col: 'AD', dari: 1, sampai: 12 },
];
export const NILAI_K1 = [0, 4, 7, 10];

/* ---------- Indikator & kelompok ---------- */

const klasterBaris2 = r => (r < 99 ? 2 : r < 167 ? 3 : r < 209 ? 4 : 5);
export const INDIKATOR = [
  ...KATALOG.k1.map(x => ({ ...x, s: 1, klaster: 1 })),
  ...KATALOG.k2.map(x => ({ ...x, s: 2, klaster: klasterBaris2(x.r) })),
];
export const KELOMPOK = [
  ...KATALOG.g1.map(x => ({ ...x, s: 1, klaster: 1 })),
  ...KATALOG.g2.map(x => ({ ...x, s: 2, klaster: x.r === 238 ? 0 : klasterBaris2(x.r) })),
];
export const REKAP = KATALOG.rekap;
export const CONTOH_VERIF = KATALOG.contoh;
const pad3 = n => String(n).padStart(3, '0');
export const idIndikator = (tahun, it) => `p_${tahun}_${it.klaster}_${pad3(it.r)}`;
const byKey = new Map(INDIKATOR.map(it => [`${it.klaster}_${pad3(it.r)}`, it]));
export function indikatorDari(id) {
  const m = /^p_(\d{4})_([1-5]_\d{3})$/.exec(id || '');
  const it = m && byKey.get(m[2]);
  return it ? { tahun: Number(m[1]), it } : null;
}

/* ---------- Hitung ---------- */

const num = v => { if (v === '' || v === null || v === undefined) return null; const n = Number(v); return Number.isFinite(n) ? n : null; };
const sum = a => a.reduce((x, y) => x + (y ?? 0), 0);
const avg = a => { const b = a.filter(x => x !== null); return b.length ? sum(b) / b.length : null; }; // AVERAGE: sel kosong diabaikan
const last = a => { for (let i = a.length - 1; i >= 0; i--) if (a[i] !== null) return a[i]; return null; }; // isian terakhir (0 ikut dihitung)
const bagi = (a, b) => (a === null || !b ? 0 : Math.min(1, a / b)); // dibatasi 100%

export const bulanan = row => Array.from({ length: 12 }, (_, i) => num(row && row[`b${i + 1}`]));

// Baris (KLASTER 2,3,4,5) yang diperlakukan khusus:
const KONDISI = new Set([62, 63, 64, 136]); // isian = keadaan saat itu, bukan tambahan: pakai isian terakhir, jangan dijumlah
const MAKIN_RENDAH = new Set([62, 63, 64, 85, 96, 126, 157]); // stunting, underweight, wasting, merokok: makin rendah makin baik
export const makinRendah = it => it.s === 2 && (MAKIN_RENDAH.has(it.r) || (!!it.tier && it.r !== 136));
/** Cara menggabungkan bulan: 'sum' dijumlah, 'last' isian terakhir, 'avg' rata-rata. */
export const caraGabung = it => (KONDISI.has(it.r) ? 'last' : it.w);

/** Target persen: isian admin, atau target di file. Yang di file berupa teks ("≥95%", "≤20%") tetap memakai angka di rumus. */
export const targetTetap = it => it.target === undefined;
export const targetDari = (it, row) => { const t = num(row && row.target); return targetTetap(it) ? it.j : (t ?? it.target); };

/** Klaster 2-5: target sasaran, total, cakupan 6 periode + tahunan. Klaster 1: posisi nilai di akhir tiap periode. */
export function hitungIndikator(it, row) {
  const b = bulanan(row);
  const terisi = b.filter(x => x !== null).length;
  if (it.s === 1) {
    const c = PERIODE.map(p => last(b.slice(0, p.sampai)) ?? 0);
    return { b, total: c[6], c, terisi };
  }
  const I = num(row && row.sasaran), T = targetDari(it, row), J = (I ?? 0) * T, w = caraGabung(it);
  const c = PERIODE.map(p => {
    const x = w === 'last' ? last(b.slice(0, p.sampai)) : (w === 'avg' ? avg : a => (a.some(y => y !== null) ? sum(a) : null))(b.slice(p.dari - 1, p.sampai));
    if (x === null || !I) return 0;
    const porsi = w === 'sum' ? (p.sampai - p.dari + 1) / 12 : 1; // target setahun dibagi sesuai panjang periode
    if (it.tier) return skala(it.tier, x / (I * porsi));
    if (MAKIN_RENDAH.has(it.r)) { const r = x / (I * porsi); return r <= T ? 1 : T / r; }
    return bagi(x, J * porsi);
  });
  return { b, sasaran: I, J, total: w === 'sum' ? sum(b) : (w === 'last' ? last(b) : avg(b)) ?? 0, c, terisi };
}
// Skala nilai yang tertulis di kolom Cara Penghitungan (KB dan penggunaan obat).
function skala(tier, x) {
  const hit = tier.slice(0, -1).find(([o, v]) => (o === '>=' ? x >= v : o === '<=' ? x <= v : x < v));
  const ekor = tier[tier.length - 1];
  return hit ? hit[2] : ekor === 'r' ? x : ekor;
}

/**
 * Hitung satu tahun. `rows`: Map id → baris isian. `tipe`: '1' rawat inap, '2' non rawat inap.
 * Hasil: ind (per id indikator), k1/k2 (per baris Excel, 7 periode), rekap (urutan REKAP), cakupan & kategori per periode.
 */
export function hitungTahun(tahun, rows, tipe = '1') {
  const ind = new Map(), k1 = {}, k2 = {};
  for (const it of INDIKATOR) {
    const id = idIndikator(tahun, it);
    const h = hitungIndikator(it, rows.get(id));
    ind.set(id, h);
    (it.s === 1 ? k1 : k2)[it.r] = h.c;
  }
  const ri = String(tipe) === '1';
  // Nilai kelompok = rata-rata anggotanya; kelompok Rawat Inap hanya ikut bila puskesmas rawat inap.
  const kelompok = (nilai, daftar) => {
    const g = new Map(daftar.map(x => [x.r, x]));
    const cari = r => (nilai[r] ??= PERIODE.map((_, i) => avg(g.get(r).avg.filter(x => x !== g.get(r).ri || ri).map(x => cari(x)[i]))));
    daftar.forEach(x => cari(x.r));
  };
  kelompok(k1, KATALOG.g1); kelompok(k2, KATALOG.g2);
  const manajemen = k1[148], pelayanan = k2[238];
  return { ind, k1, k2, rekap: REKAP.map(x => (x.s === 1 ? k1 : k2)[x.r]), manajemen, pelayanan, kategori: manajemen.map((m, i) => kategori(m, pelayanan[i])) };
}

/** Tabel kategori di tab REKAPITULASI. `m` skala 0-10, `p` pecahan 0-1. */
export function kategori(m, p) {
  if (p > 0.9) return m > 8.4 ? 'Baik' : m >= 5.5 ? 'Cukup' : 'Kurang';
  if (p >= 0.81) return m >= 5.5 ? 'Cukup' : 'Kurang';
  return 'Kurang';
}

/* ---------- Angka ---------- */

/** Baca angka gaya Indonesia: "1.200" = 1200, "2,6" = 2.6. Kembalikan '' bila kosong, null bila tidak sah. */
export function bacaAngka(s) {
  s = String(s ?? '').trim().replace(/\s/g, '');
  if (s === '') return '';
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '');
  s = s.replace(',', '.');
  return /^\d+(\.\d+)?$/.test(s) ? String(Number(s)) : null;
}
const nf = d => new Intl.NumberFormat('id-ID', { maximumFractionDigits: d });
export const fmtAngka = (v, d = 2) => (v === '' || v === null || v === undefined ? '' : nf(d).format(Number(v)));
export const fmtPersen = (v, d = 1) => `${nf(d).format((v || 0) * 100)}%`;
export const fmtNilai = (s, v) => (s === 1 ? nf(2).format(v || 0) : fmtPersen(v));
