// Satu klaster: daftar indikator PKP dengan isian cepat, pencarian, dan filter.
import { state } from '../../data/store.js';
import { fmtAngka, fmtNilai, fmtPersen, idIndikator, INDIKATOR, KELOMPOK } from './hitung.js';
import { isianAngka, judulIsian, skorBtn } from './isian.js';
import { adaBulan, barisOf, H, indikatorK, nilaiKelompok } from './pkp.js';
import { BULAN_NAMA, esc } from '../../inti/format.js';
import { canManageBoard } from '../../inti/izin.js';
import { icon } from '../../ui/ikon.js';
import { AKSI, backBtn, barTitle, periodChip, render, syncBtn, tambal, VIEWS } from '../../ui/kerangka.js';
import { boardAv, bolehIsi, buktiOf, D, papanK, peranK, serverSiap, ui } from '../../ui/konteks.js';

function barisIndikator(it) {
  const id = idIndikator(ui.tahun, it), row = barisOf(id), h = H().ind.get(id);
  const ro = !bolehIsi(it.klaster);
  const n = buktiOf(id).length;
  const sub = it.s === 1 ? `nilai tahunan ${fmtAngka(h.total)}`
    : `${row.sasaran ? `sasaran ${fmtAngka(row.sasaran)}` : '<span class="late">sasaran belum diisi</span>'} · cakupan tahunan ${fmtPersen(h.c[6])}`;
  return `<div class="ind" data-p="${id}"><a class="ind-t" href="#/i/${id}"><b>${it.no ? `${esc(it.no)}. ` : ''}${esc(it.nama)}</b><span class="muted small">${sub}${n ? ` · ${n} bukti` : ''}</span></a>
    ${it.s === 1 ? skorBtn(id, it, ro) : isianAngka(id, `b${ui.bulan}`, row[`b${ui.bulan}`], judulIsian(it), ro)}</div>`;
}

const FILTER = [['semua', 'Semua', () => true],
  ['kosong', 'Belum diisi', (it, id) => !adaBulan(id)],
  ['sasaran', 'Tanpa sasaran', (it, id) => it.s === 2 && !barisOf(id).sasaran]];

VIEWS.klaster = {
  tab: 'kinerja',
  induk: () => '#/kinerja',
  bar: r => {
    const k = Number(r.id), b = papanK(k);
    return `${backBtn()}${boardAv(k, 'sm')}${barTitle(`Klaster ${k}`, esc(b.nama.replace(/^klaster\s*\d\s*-?\s*/i, '')))}
      <div class="ab-actions">${periodChip()}${syncBtn()}${b.id && canManageBoard(state.me, b.id, D().members) ? `<button class="ab-btn" data-act="board-settings" data-id="${b.id}" aria-label="Kelola klaster">${icon('sliders')}</button>` : ''}</div>`;
  },
  body: r => {
    const k = Number(r.id);
    if (!peranK(k)) return '<div class="empty"><p>Klaster tidak ditemukan atau Anda bukan anggotanya.</p><a class="btn" href="#/">Kembali</a></div>';
    const q = ui.search.trim().toLowerCase();
    const cocok = indikatorK(k).filter(it => !q || `${it.nama} ${it.keg || ''}`.toLowerCase().includes(q));
    const filters = FILTER.filter(f => k > 1 || f[0] !== 'sasaran');
    const fn = (filters.find(f => f[0] === ui.filter) || filters[0])[2];
    const tampil = new Set(cocok.filter(it => fn(it, idIndikator(ui.tahun, it))).map(it => it.r));
    // urutan & judul kelompok sama dengan Excel; kelompok tanpa isi disembunyikan
    const semua = [...KELOMPOK.filter(g => g.klaster === k && g.kode).map(g => ({ g, r: g.r })), ...INDIKATOR.filter(it => it.klaster === k && tampil.has(it.r)).map(it => ({ it, r: it.r }))].sort((a, z) => a.r - z.r);
    const punyaIsi = g => g.avg.some(x => tampil.has(x) || KELOMPOK.some(y => y.s === g.s && y.r === x && punyaIsi(y)));
    let html = '', buka = false;
    for (const x of semua) {
      if (x.g) {
        if (!punyaIsi(x.g)) continue;
        if (buka) { html += '</div>'; buka = false; }
        html += `<h2 class="grp lv${x.g.kode.split('.').length}" data-p="g${x.g.r}"><span>${esc(x.g.kode)} ${esc(x.g.nama)}</span><b>${fmtNilai(x.g.s, nilaiKelompok(x.g))}</b></h2>`;
      } else {
        if (!buka) { html += '<div class="list ind-list">'; buka = true; }
        html += barisIndikator(x.it);
      }
    }
    if (buka) html += '</div>';
    const kosong = { semua: 'Tidak ada indikator yang cocok.', kosong: `Semua indikator sudah terisi untuk ${BULAN_NAMA[ui.bulan - 1]}.`, sasaran: 'Semua indikator sudah punya sasaran.' }[ui.filter];
    return `<div class="wrap">
      ${bolehIsi(k) ? '' : `<div class="info-bar">${icon('eye')}<span>${serverSiap() ? 'Anda <b>pengamat</b> di klaster ini: bisa melihat dan menulis catatan.' : 'Pengisian dikunci sampai server diperbarui.'}</span></div>`}
      <label class="searchbox">${icon('search')}<input id="q" type="search" placeholder="Cari indikator…" value="${esc(ui.search)}" autocomplete="off"></label>
      <div class="chips" data-keep="chips">${filters.map(([f, l, t]) => `<button class="chip ${ui.filter === f ? 'on' : ''}" data-act="filter" data-f="${f}">${l}<span class="chip-n" data-p="n-${f}">${cocok.filter(it => t(it, idIndikator(ui.tahun, it))).length}</span></button>`).join('')}</div>
      <p class="hint left">${k === 1 ? `Pilih nilai 0, 4, 7, atau 10 untuk <b>${BULAN_NAMA[ui.bulan - 1]}</b>. Ketuk nama indikator untuk melihat arti tiap nilai.` : `Isi pencapaian <b>${BULAN_NAMA[ui.bulan - 1]}</b> saja (bukan akumulasi). Ketuk nama indikator untuk definisi dan cara hitungnya.`}</p>
      ${html || `<div class="empty small-empty"><p>${kosong}</p></div>`}</div>`;
  },
  update: r => tambal(VIEWS.klaster, r),
};

AKSI.filter = a => { ui.filter = a.dataset.f; render(true); };
document.addEventListener('input', e => { if (e.target.id === 'q') { ui.search = e.target.value; render(true); } });
