// Cetak dan unduh CSV (rekap, isian, verifikasi).
import { fmtAngka, fmtNilai, fmtPersen, idIndikator, INDIKATOR, PERIODE, targetDari } from './hitung.js';
import { barisOf, H, rekapSaya } from './pkp.js';
import { verifRow, VF } from './verifikasi.js';
import { BLN } from '../../inti/format.js';
import { AKSI } from '../../ui/kerangka.js';
import { buktiOf, lengkap, peranK, ui } from '../../ui/konteks.js';

function unduhCsv(nama, baris) {
  const q = v => `"${String(v ?? '').replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`;
  const blob = new Blob([`\ufeff${baris.map(b => b.map(q).join(';')).join('\r\n')}`], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nama;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
function csvRekap() {
  const h = H(), n = (s, v) => v.map(x => fmtNilai(s, x));
  const out = [['No', 'Klaster', ...PERIODE.map(p => p.label)], ...rekapSaya().map(x => [x.kode, x.nama, ...n(x.s, h.rekap[x.i])])];
  if (peranK(1)) out.push(['', 'CAKUPAN MANAJEMEN', ...n(1, h.manajemen)]);
  if ([2, 3, 4, 5].every(peranK)) out.push(['', 'CAKUPAN PELAYANAN KLASTER', ...n(2, h.pelayanan)]);
  if (lengkap()) out.push(['', 'KATEGORI', ...h.kategori]);
  unduhCsv(`rekap-pkp-${ui.tahun}.csv`, out);
}
function csvIsian() {
  const out = [['Klaster', 'Baris Excel', 'No', 'Indikator', 'Satuan', 'Total Sasaran', 'Target', ...BLN, 'Total', ...PERIODE.map(p => `Cakupan ${p.short}`), 'Keterangan', 'Jumlah Bukti']];
  INDIKATOR.filter(it => peranK(it.klaster)).forEach(it => {
    const id = idIndikator(ui.tahun, it), row = barisOf(id), h = H().ind.get(id), T = targetDari(it, row);
    out.push([it.klaster, it.r, it.no, it.nama, it.satuan, fmtAngka(row.sasaran, 6), it.s === 1 ? '' : T !== null ? fmtPersen(T, 2) : it.targetTeks,
      ...BLN.map((b, i) => fmtAngka(row[`b${i + 1}`], 6)), fmtAngka(h.total, 6), ...(it.s === 1 ? PERIODE.map(() => '') : h.c.map(x => fmtPersen(x))), row.keterangan, buktiOf(id).length]);
  });
  unduhCsv(`isian-pkp-${ui.tahun}.csv`, out);
}
function csvVerif() {
  const pi = PERIODE.findIndex(p => p.key === ui.periode);
  unduhCsv(`verifikasi-pkp-${ui.tahun}-${ui.periode}.csv`, [['No', 'Klaster', 'Target', 'Nilai', ...VF.map(f => f[1])],
    ...rekapSaya().map(x => { const v = verifRow(x.kode); return [x.kode, x.nama, x.s === 1 ? '>8,4' : '>90%', fmtNilai(x.s, H().rekap[x.i][pi]), ...VF.map(([k]) => v[k])]; })]);
}

AKSI.print = () => window.print();
AKSI['csv-rekap'] = () => csvRekap();
AKSI['csv-isian'] = () => csvIsian();
AKSI['csv-verif'] = () => csvVerif();
