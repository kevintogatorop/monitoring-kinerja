// Papan kerja seperti Trello: daftar klaster (#/papan) dan papan satu klaster per bulan (#/papan/<nomor klaster>).
import { esc, fmtDate } from '../../inti/format.js';
import { boardRole, klasterPapan } from '../../inti/izin.js';
import { STATUS, kolomStatus, urutkan } from '../../inti/kartu.js';
import { state } from '../../data/store.js';
import { icon } from '../../ui/ikon.js';
import { AKSI, backBtn, barTitle, go, periodChip, render, syncBtn, tambal, VIEWS } from '../../ui/kerangka.js';
import { app, avatar, boardAv, buktiOf, D, kartuSiap, notesOf, ui, wide } from '../../ui/konteks.js';
import { barusanDigeser, pasangSeret, sedangDigeser } from './seret.js';
import { hariIni, kartuBulan, lencana, papanDariKlaster, papanKelola, papanSaya, penanda, statPapan } from './pilih.js';

ui.papanTab = ui.papanTab || {};   // tab status yang dibuka per papan (HP)
ui.papanFilter = 'semua';

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const teksBulan = () => `${BULAN[ui.bulan - 1]} ${ui.tahun}`;
const kelola = b => boardRole(state.me, b.id, D().members) === 'admin';
const namaPendek = b => b.nama.replace(/^klaster\s*\d\s*-?\s*/i, '');

export const pesanServerLama = () => `<div class="empty">${icon('board', 'big')}<p>Papan kerja aktif setelah admin memasang <b>Code.gs</b> terbaru di Apps Script.</p><p class="small">Pengisian PKP tetap bisa dipakai di tab Kinerja.</p></div>`;

const FILTER = [
  ['semua', 'Semua', () => true],
  ['saya', 'Tugas saya', c => c.pj_id === state.me.id],
  ['telat', 'Terlambat', c => penanda(c).telat],
  ['tanpa', 'Tanpa PJ', c => !c.pj_id],
];

function barisPapan(b) {
  const s = statPapan(b.id), k = klasterPapan(b);
  const pct = s.total ? Math.round(s.selesai / s.total * 100) : 0;
  const catatan = [s.diperiksa && `${s.diperiksa} perlu diperiksa`, s.telat && `<span class="late">${s.telat} terlambat</span>`].filter(Boolean).join(' · ');
  return `<a class="li" href="#/papan/${k}" data-p="pp${k}">${boardAv(k)}<span class="li-body">
    <span class="li-row"><b class="li-title">${esc(namaPendek(b) || b.nama)}</b><span class="li-time strong">${pct}%</span></span>
    <span class="li-row"><span class="li-sub">${s.total} kegiatan · ${s.selesai} selesai${catatan ? ` · ${catatan}` : ''}</span></span>
    <span class="bar"><span style="width:${pct}%"></span></span></span></a>`;
}

function kartuTile(c, bisaGeser) {
  const nb = buktiOf(c.id).length, nn = notesOf(c.id).filter(n => n.tipe === 'komentar').length;
  const f = penanda(c);
  return `<article class="kcard ${f.telat ? 'telat' : ''}" data-id="${c.id}" data-act="buka-kartu" ${bisaGeser ? 'data-drag="1"' : ''} tabindex="0">
    ${c.jenis_upaya ? `<div class="kc-label">${esc(c.jenis_upaya)}</div>` : ''}
    <div class="kc-title">${esc(c.judul)}</div>
    <div class="kc-foot"><div class="kc-badges">
      ${c.tgl_target ? `<span class="badge ${f.telat ? 'late' : ''}">${icon('clock')}${fmtDate(c.tgl_target)}</span>` : ''}
      ${lencana(c)}${nb ? `<span class="badge">${icon('camera')}${nb}</span>` : ''}${nn ? `<span class="badge">${icon('msg')}${nn}</span>` : ''}
      ${c.status === 'tidak' ? '<span class="badge">Tidak terlaksana</span>' : ''}
    </div><div class="kc-members">${c.pj_id ? avatar(c.pj_id, 'xs') : '<span class="badge warn">Tanpa PJ</span>'}</div></div>
  </article>`;
}

function isiPapan(b) {
  const bisa = kelola(b);
  const filters = FILTER.filter(f => f[0] !== 'tanpa' || bisa);
  const fn = (filters.find(f => f[0] === ui.papanFilter) || filters[0])[2];
  const semua = kartuBulan(b.id);
  const list = semua.filter(fn);
  const perKolom = st => urutkan(list.filter(c => kolomStatus(c.status) === st), hariIni());
  const chips = `<div class="chips papan-chips" data-keep="chips">${filters.map(([f, l, t]) => `<button class="chip ${ui.papanFilter === f ? 'on' : ''}" data-act="papan-filter" data-f="${f}">${l}<span class="chip-n">${semua.filter(t).length}</span></button>`).join('')}</div>`;
  if (wide()) {
    return `${chips}<div class="board-cols" data-keep="cols">${STATUS.map(st => {
      const isi = perKolom(st.key);
      return `<section class="col" data-status="${st.key}"><header class="col-head"><span class="dot" style="background:${st.color}"></span><h2>${st.label}</h2><span class="count">${isi.length}</span></header>
        <div class="col-body">${isi.map(c => kartuTile(c, bisa)).join('') || '<div class="col-empty">Kosong</div>'}</div></section>`;
    }).join('')}</div>`;
  }
  const tab = ui.papanTab[b.id] || 'berjalan';
  const isi = perKolom(tab);
  return `<div class="wrap">${chips}<div class="kc-list">${isi.map(c => kartuTile(c, bisa)).join('') || `<div class="empty small-empty"><p>Tidak ada kegiatan "${STATUS.find(s => s.key === tab).label}" di ${teksBulan()}.</p></div>`}</div>
    ${bisa && isi.length ? '<p class="hint">Tekan lama kartu untuk memindahkan statusnya.</p>' : ''}</div>`;
}

VIEWS.papan = {
  induk: r => (r.id ? '#/papan' : '#/'),
  bar: r => {
    if (!r.id) return `${barTitle('Papan kerja', teksBulan())}<div class="ab-actions">${periodChip()}${syncBtn()}</div>`;
    const b = papanDariKlaster(r.id);
    if (!b) return `${backBtn()}${barTitle('Papan kerja')}`;
    return `${backBtn()}${boardAv(r.id, 'sm')}${barTitle(`Klaster ${r.id}`, esc(namaPendek(b)))}
      <div class="ab-actions">${periodChip()}${syncBtn()}<a class="ab-btn" href="#/arahan/${r.id}" aria-label="Arahan klaster" title="Arahan klaster">${icon('pin')}</a>${kelola(b) ? `<button class="ab-btn" data-act="board-settings" data-id="${b.id}" aria-label="Kelola klaster">${icon('sliders')}</button>` : ''}</div>`;
  },
  sub: r => {
    const b = r.id && kartuSiap() && papanDariKlaster(r.id);
    if (!b || wide()) return '';
    const tab = ui.papanTab[b.id] || 'berjalan';
    const semua = kartuBulan(b.id);
    return `<div class="tabs">${STATUS.map(s => `<button class="tab ${tab === s.key ? 'on' : ''}" data-act="papan-tab" data-b="${b.id}" data-status="${s.key}">${s.short}<span>${semua.filter(c => kolomStatus(c.status) === s.key).length}</span></button>`).join('')}</div>`;
  },
  mainClass: r => (r.id && wide() && kartuSiap() ? 'board-main' : ''),
  body: r => {
    if (!kartuSiap()) return pesanServerLama();
    if (!r.id) {
      const list = papanSaya();
      return `<div class="wrap"><div class="list">${list.map(barisPapan).join('') || `<div class="empty">${icon('board', 'big')}<p>Anda belum menjadi anggota klaster mana pun. Hubungi admin.</p></div>`}</div>
        <p class="hint">Angka kanan = persen kegiatan ${teksBulan()} yang sudah selesai.</p>
        ${papanKelola().length ? `<button class="btn block" data-act="impor-rpk">${icon('upload')}<span>Impor RPK dari Excel</span></button>` : ''}</div>`;
    }
    const b = papanDariKlaster(r.id);
    if (!b) return '<div class="empty"><p>Klaster tidak ditemukan atau Anda bukan anggotanya.</p><a class="btn" href="#/papan">Kembali</a></div>';
    return isiPapan(b);
  },
  fab: r => {
    const b = r.id && kartuSiap() && papanDariKlaster(r.id);
    return b && kelola(b) ? `<button class="fab" data-act="kartu-baru" data-board="${b.id}" aria-label="Kegiatan baru">${icon('plus')}</button>` : '';
  },
  mount: r => {
    const root = r.id && app.querySelector('.board-cols, .kc-list');
    if (root) pasangSeret(root, wide());
  },
  // papan digambar ulang saat data berubah, kecuali ketika kartu sedang digeser
  update: r => { if (!r.id) tambal(VIEWS.papan, r); else if (!sedangDigeser()) render(true); },
};

AKSI['buka-kartu'] = a => { if (!barusanDigeser()) go(`#/k/${a.dataset.id}`); };
AKSI['papan-filter'] = a => { ui.papanFilter = a.dataset.f; render(true); };
AKSI['papan-tab'] = a => { ui.papanTab[a.dataset.b] = a.dataset.status; render(true); };
