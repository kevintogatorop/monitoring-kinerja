// Mesin hitung PKP. Hasilnya SENGAJA persis sama dengan rumus di file Excel Dinkes (keputusan 26 Des 2026),
// termasuk rumus yang janggal. Jangan "dibetulkan" di sini tanpa persetujuan; daftar kejanggalannya ada di HANDOFF.md.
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
export const VERIF_KOLOM = KATALOG.verifKolom; // kolom Rekapitulasi yang dibaca tiap lembar Verifikasi di Excel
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
const last = a => { for (let i = a.length - 1; i >= 0; i--) if (a[i] > 0) return a[i]; return 0; }; // nilai terakhir yang > 0
const bagi = (a, b) => (a === null || !b ? 0 : Math.min(1, a / b)); // IFERROR(...;0), dibatasi 100%

export const bulanan = row => Array.from({ length: 12 }, (_, i) => num(row && row[`b${i + 1}`]));

/** Target yang dipakai rumus: kolom Target (bisa diubah admin) atau angka tetap di dalam rumus Excel. */
export const targetTetap = it => typeof it.j === 'number' || it.j === 'sumI80';
export const targetDari = (it, row) => { const t = num(row && row.target); return t !== null && !targetTetap(it) ? t : (it.target ?? null); };

/** Klaster 2-5: target sasaran, total, cakupan 6 periode + tahunan. */
export function hitungIndikator(it, row) {
  const b = bulanan(row);
  if (it.s === 1) return { b, total: last(b), terisi: b.filter(x => x !== null).length };
  const I = num(row && row.sasaran);
  const S = sum(b);
  const J = it.j === 'G' ? (I ?? 0) * targetDari(it, row)
    : it.j === 'sumG' ? S * targetDari(it, row)
      : it.j === 'sumI80' ? (I ? S / I * 0.8 : 0)
        : (I ?? 0) * it.j;
  const W = it.w === 'sum' ? S : it.w === 'last' ? last(b) : (avg(b) ?? 0);
  const c = PERIODE.slice(0, 6).map(p => { const x = b.slice(p.dari - 1, p.sampai); return bagi(it.w === 'avg' ? avg(x) : sum(x), J); });
  let th;
  if (it.tier) {
    th = 0;
    if (I) {
      const x = W / I;
      const hit = it.tier.slice(0, -1).find(([o, v]) => (o === '>=' ? x >= v : o === '<=' ? x <= v : x < v));
      const ekor = it.tier[it.tier.length - 1];
      th = hit ? hit[2] : ekor === 'r' ? x : ekor;
    }
  } else th = bagi(W, J);
  return { b, sasaran: I, J, total: W, c: [...c, th], terisi: b.filter(x => x !== null).length };
}

/**
 * Hitung satu tahun. `rows`: Map id → baris isian. `tipe`: '1' rawat inap, '2' non rawat inap.
 * Hasil: ind (per id indikator), k1/k2 (per baris Excel), rekap (urutan REKAP, 7 periode), cakupan & kategori per periode.
 */
export function hitungTahun(tahun, rows, tipe = '1') {
  const ind = new Map(), k1 = {}, k2 = {};
  for (const it of INDIKATOR) {
    const id = idIndikator(tahun, it);
    const h = hitungIndikator(it, rows.get(id));
    ind.set(id, h);
    if (it.s === 1) k1[it.r] = [...h.b, h.total]; else k2[it.r] = h.c;
  }
  const g1 = new Map(KATALOG.g1.map(g => [g.r, g])), g2 = new Map(KATALOG.g2.map(g => [g.r, g]));
  const ri = String(tipe) === '1';
  const nilai1 = r => {
    if (k1[r]) return k1[r];
    const g = g1.get(r);
    const anak = g.avg.map(x => [x, nilai1(x)]);
    return (k1[r] = Array.from({ length: 13 }, (_, i) => {
      // Excel: hanya kolom Januari yang membaca tipe puskesmas; kolom lain selalu tanpa Rawat Inap.
      const pakai = g.ri ? anak.filter(([x]) => x !== g.ri || (ri && i === 0)) : anak;
      return avg(pakai.map(([, v]) => v[i])) ?? 0;
    }));
  };
  const nilai2 = r => {
    if (k2[r]) return k2[r];
    const g = g2.get(r);
    const anak = g.avg.filter(x => x !== g.ri || ri).map(nilai2);
    return (k2[r] = PERIODE.map((p, i) => (g.nol && g.nol.includes(p.col) ? 0 : avg(anak.map(v => v[i])))));
  };
  KATALOG.g1.forEach(g => nilai1(g.r)); KATALOG.g2.forEach(g => nilai2(g.r));
  const bulanK1 = [2, 5, 5, 8, 11, 11, 12]; // Mar, Jun, Jun, Sep, Des, Des, TOTAL
  const p1 = r => bulanK1.map(i => k1[r][i]);
  const rekap = REKAP.map(x => (x.s === 1 ? p1(x.r) : k2[x.r]));
  const manajemen = p1(148), pelayanan = k2[238];
  return { ind, k1, k2, rekap, manajemen, pelayanan, kategori: manajemen.map((m, i) => kategori(m, pelayanan[i])) };
}

/** Rumus kategori Excel. `p` berupa pecahan (0-1) tetapi dibandingkan dengan 90 dan 81, jadi di Excel hasilnya selalu "Kurang". */
export function kategori(m, p) {
  if (p > 90) return m > 8.4 ? 'Baik' : m >= 5.5 ? 'Cukup' : 'Kurang';
  if (p >= 81) return m >= 5.5 ? 'Cukup' : 'Kurang';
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
