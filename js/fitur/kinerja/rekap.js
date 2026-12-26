// Rekapitulasi PKP: tabel per periode, grafik per klaster, kategori kinerja.
import { fmtNilai, idIndikator, PERIODE } from './hitung.js';
import { adaBulan, H, indikatorK, kopCetak, periodeChips, rekapSaya } from './pkp.js';
import { esc, fmtDate, todayStr } from '../../inti/format.js';
import { icon } from '../../ui/ikon.js';
import { barTitle, backBtn, syncBtn, tahunChip, VIEWS } from '../../ui/kerangka.js';
import { APP_NAME, klasterSaya, papanK, peranK, ui } from '../../ui/konteks.js';

VIEWS.rekap = {
  tab: 'kinerja',
  induk: () => '#/kinerja',
  bar: () => `${backBtn()}${barTitle('Rekapitulasi', `Penilaian Kinerja Puskesmas ${ui.tahun}`)}<div class="ab-actions">${tahunChip()}${syncBtn()}</div>`,
  body: () => {
    const pi = PERIODE.findIndex(p => p.key === ui.periode), P = PERIODE[pi], h = H();
    const rows = rekapSaya();
    const bisaPel = [2, 3, 4, 5].every(peranK), bisaMan = !!peranK(1);
    const kolom = (s, v) => PERIODE.map((p, i) => `<td class="${i === pi ? 'on' : ''}">${fmtNilai(s, v[i])}</td>`).join('');
    const tr = x => `<tr class="${x.kode.includes('.') ? '' : 'kl'}"><td>${esc(x.kode)}</td><th scope="row">${esc(x.nama.replace(/^Klaster \d /, ''))}</th>${kolom(x.s, h.rekap[x.i])}</tr>`;
    const tot = (n, s, v) => `<tr class="tot"><td></td><th scope="row">${n}</th>${kolom(s, v)}</tr>`;
    const tabel = isi => `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>No</th><th>Klaster</th>${PERIODE.map((p, i) => `<th class="${i === pi ? 'on' : ''}">${p.short}</th>`).join('')}</tr></thead><tbody>${isi}</tbody></table></div>`;
    const grafik = k => {
      const list = rows.filter(x => x.k === k && x.kode.split('.').length === 2);
      if (!list.length) return '';
      const s = k === 1 ? 1 : 2, maks = s === 1 ? 10 : 1, t = s === 1 ? 84 : 90;
      return `<section class="card"><h3>${esc(papanK(k).nama)}</h3><div class="grafik" style="--t:${t}%">${list.map(x => { const v = h.rekap[x.i][pi]; return `<div class="gr"><span class="gr-n">${esc(x.nama)}</span><span class="gr-b"><i style="width:${v / maks * 100}%"></i></span><b>${fmtNilai(s, v)}</b></div>`; }).join('')}</div>
        <p class="muted small">Garis tegak = batas target (${s === 1 ? '8,4' : '90%'}).</p></section>`;
    };
    return `<div class="wrap lebar rekap">${kopCetak('Rekapitulasi Penilaian Kinerja Puskesmas')}
      ${periodeChips()}
      ${bisaMan && bisaPel ? `<section class="card hasil"><div><small>Cakupan Manajemen</small><b>${fmtNilai(1, h.manajemen[pi])}</b></div><div><small>Cakupan Pelayanan</small><b>${fmtNilai(2, h.pelayanan[pi])}</b></div>
        <div class="kat ${h.kategori[pi].toLowerCase()}"><small>Kinerja ${P.label}</small><b>${h.kategori[pi]}</b></div></section>
        <p class="hint left">Rumus sudah diperbaiki, jadi angkanya bisa berbeda dari file Excel Dinkes yang asli.</p>` : ''}
      ${bisaMan && !indikatorK(1).some(it => Array.from({ length: P.sampai - P.dari + 1 }, (_, i) => P.dari + i).some(b => adaBulan(idIndikator(ui.tahun, it), b))) ? `<div class="info-bar">${icon('alert')}<span>Klaster 1 belum diisi sama sekali pada ${P.label}. Nilainya masih memakai isian sebelumnya.</span></div>` : ''}
      ${bisaMan ? `<h2 class="sec">Manajemen</h2>${tabel(rows.filter(x => x.s === 1).map(tr).join('') + tot('CAKUPAN MANAJEMEN', 1, h.manajemen))}` : ''}
      ${rows.some(x => x.s === 2) ? `<h2 class="sec">Pelayanan klaster</h2>${tabel(rows.filter(x => x.s === 2).map(tr).join('') + (bisaPel ? tot('CAKUPAN PELAYANAN KLASTER', 2, h.pelayanan) : ''))}` : ''}
      <h2 class="sec">Grafik ${P.label}</h2>${klasterSaya().map(grafik).join('')}
      <section class="card"><details><summary><span class="link-like">Tabel kategori kinerja (dari file Excel)</span></summary>
        <div class="tbl-wrap"><table class="tbl kecil"><thead><tr><th>Pelayanan \\ Manajemen</th><th>Baik &gt; 8,4</th><th>Cukup 5,5–8,4</th><th>Kurang &lt; 5,5</th></tr></thead><tbody>
        <tr><th scope="row">Baik &gt; 90%</th><td>Baik</td><td>Cukup</td><td>Kurang</td></tr><tr><th scope="row">Cukup 81–90%</th><td>Cukup</td><td>Cukup</td><td>Kurang</td></tr><tr><th scope="row">Kurang &lt; 81%</th><td>Kurang</td><td>Kurang</td><td>Kurang</td></tr></tbody></table></div></details></section>
      <div class="rk-actions no-print"><button class="btn" data-act="print">${icon('printer')} Cetak / PDF</button><button class="btn" data-act="csv-rekap">${icon('download')} Unduh rekap (CSV)</button><button class="btn" data-act="csv-isian">${icon('download')} Unduh semua isian (CSV)</button></div>
      <p class="muted small print-only">Dicetak ${fmtDate(todayStr(), true)} dari aplikasi ${esc(APP_NAME)}.</p></div>`;
  },
};
