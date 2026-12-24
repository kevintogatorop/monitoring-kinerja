// Antarmuka Monitoring Kinerja Digital Puskesmas — dirancang untuk HP (gaya WhatsApp), tetap bisa dipakai di laptop.
import { state, subscribe, init, login, logout, dispatch, dispatchMany, sync, adminCall, getFile, resetDemo } from './store.js';
import { readXlsx, fillMerges } from './xlsx.js';
import { parseRpkRows, pickSheet, suggestKlaster, findHeader, formatRp } from './rpk-import.js';
import {
  STATUSES, STATUS, ROLE_LABEL, RPK_FIELDS, BOARD_COLORS, uid, todayStr, thisPeriod, boardRole, canEdit,
  canManageBoard, cardFlags, fmtPeriod, fmtDate, fmtTime, BULAN_NAMA, initials, avatarColor, esc, isDocName, fmtSize,
} from './core.js';

const app = document.getElementById('app');
const dialogRoot = document.getElementById('dialog-root');
const CFG = window.RPK_CONFIG || {};
const APP_NAME = CFG.NAMA_APLIKASI || 'Monitoring Kinerja Digital Puskesmas';
const APP_SUB = CFG.SUBJUDUL || 'Pemantauan Rencana Pelaksanaan Kegiatan Puskesmas';
const MAX_USERS = CFG.MAX_USERS || 50;

const ui = { periode: thisPeriod(), search: '', filter: null, klaster: '', boardTab: {}, calBoard: '', calDay: null, dragging: false };
let installPrompt = null;
let justDragged = false;
let lastKey = null;
let navDepth = 0;
const wide = () => matchMedia('(min-width: 900px)').matches;
const finePointer = () => matchMedia('(pointer: fine)').matches;

/* ============================ Ikon ============================ */
const P = {
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  board: 'M3 3h7v18H3zM14 3h7v11h-7z',
  calendar: 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z',
  chart: 'M3 3v18h18M7 16v-5M12 16V8M17 16v-8',
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
  user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  plus: 'M12 5v14M5 12h14',
  x: 'M18 6 6 18M6 6l12 12',
  clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2',
  play: 'M7 4v16l13-8z',
  check: 'M20 6 9 17l-5-5',
  clip: 'm21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48',
  msg: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z',
  alert: 'M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0zM12 9v4M12 17h.01',
  camera: 'M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  cloud: 'M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9z',
  cloudoff: 'm2 2 20 20M5.78 5.78A7 7 0 0 0 9 19h8.5a4.5 4.5 0 0 0 1.31-.2M21.53 16.5A4.5 4.5 0 0 0 17.5 10h-1.79A7 7 0 0 0 9.5 5.06',
  refresh: 'M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5',
  back: 'M19 12H5M12 19l-7-7 7-7',
  chevR: 'm9 18 6-6-6-6',
  chevL: 'm15 18-6-6 6-6',
  chevD: 'm6 9 6 6 6-6',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.35-4.35',
  sliders: 'M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6',
  copy: 'M20 9h-9a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-9a2 2 0 0 0-2-2zM5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1',
  archive: 'M21 8v13H3V8M1 3h22v5H1zM10 12h4',
  download: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3',
  printer: 'M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v8H6z',
  upload: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12',
  logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
  key: 'M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.78 7.78 5.5 5.5 0 0 1 7.78-7.78zm0 0L15.5 7.5m0 0 3 3L22 7l-3-3m-3.5 3.5L19 4',
  phone: 'M17 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2zM12 18h.01',
  trash: 'M3 6h18M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2',
  file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6',
  eye: 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  send: 'M22 2 11 13M22 2l-7 20-4-9-9-4z',
  info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 16v-4M12 8h.01',
  dots: 'M12 5h.01M12 12h.01M12 19h.01',
};
const icon = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;

/* ============================ Data bantu ============================ */

const D = () => state.data || { users: [], boards: [], members: [], cards: [], notes: [], bukti: [] };
const userById = id => D().users.find(u => u.id === id);
const boardById = id => D().boards.find(b => b.id === id);
const cardById = id => D().cards.find(c => c.id === id);
const buktiOf = cid => D().bukti.filter(b => b.kartu_id === cid);
const notesOf = cid => D().notes.filter(n => n.kartu_id === cid);
const membersOf = bid => D().members.filter(m => m.board_id === bid);
const sortedBoards = () => [...D().boards].sort((a, b) => Number(a.urutan || 0) - Number(b.urutan || 0));
const anggotaIds = c => (c.anggota || '').split(',').filter(Boolean);
const flagsOf = c => cardFlags(c, buktiOf(c.id).length);
const dueOf = c => (c.status === 'tidak' && c.tgl_target_baru ? c.tgl_target_baru : c.tgl_target);
const klasterShort = b => (b ? (b.nama.split(' - ')[0] || b.nama) : '');
const firstName = u => (u ? u.nama.replace(/^(dr|drg|ns|bd|apt)\.?\s+/i, '').split(' ')[0] : '?');
const canEditAny = () => D().boards.some(b => canEdit(state.me, b.id, D().members));
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const hhmm = iso => { const d = new Date(iso); return `${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`; };
const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const fmtPeriodShort = p => (p ? `${BLN[Number(p.slice(5, 7)) - 1]} ${p.slice(0, 4)}` : 'Semua');

function filterCards(cards, { periode = ui.periode, search = ui.search } = {}) {
  const q = search.trim().toLowerCase();
  return cards.filter(c => {
    if (periode && c.periode !== periode) return false;
    if (q && !`${c.judul} ${c.jenis_upaya} ${c.pj}`.toLowerCase().includes(q)) return false;
    return true;
  });
}

function avatar(userId, size = '') {
  const u = userById(userId);
  const name = u ? u.nama : '?';
  return `<span class="av ${size}" style="background:${avatarColor(userId)}" title="${esc(name)}">${esc(initials(name))}</span>`;
}
const statusAv = (status, size = '') => `<span class="st-av ${size}" style="--sc:${STATUS[status].color}" title="${STATUS[status].label}">${icon(STATUS[status].icon)}</span>`;
const boardAv = (b, size = '') => `<span class="bd-av ${size}" style="--bc:${esc(b.warna || '#00753B')}">${esc((b.nama.match(/\d+/) || [initials(b.nama)])[0])}</span>`;

function toast(msg, type = '') {
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.textContent = msg;
  document.getElementById('toasts').appendChild(t);
  setTimeout(() => t.classList.add('out'), 3500);
  setTimeout(() => t.remove(), 4000);
}

function shiftPeriod(p, n) {
  const [y, m] = (p || thisPeriod()).split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/* ============================ Rute ============================ */

function parseRoute() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  return { view: parts[0] || 'beranda', id: parts[1] || null, sub: parts[2] || null };
}
const go = hash => { location.hash = hash; };
function parentOf(r) {
  if (r.view === 'k' && r.sub === 'info') return `#/k/${r.id}`;
  if (r.view === 'papan' && r.id) return '#/papan';
  return '#/';
}
function goBack() {
  if (navDepth > 0) history.back();
  else go(parentOf(parseRoute()));
}

/* ============================ Kerangka layar ============================ */

const VIEWS = {};

function render(force) {
  if (!state.me || !state.data || state.needLogin) { lastKey = null; renderLogin(); return; }
  if (ui.dragging) return;
  const r = parseRoute();
  const V = VIEWS[r.view] || VIEWS.beranda;
  const key = `${location.hash}|${wide() ? 'w' : 'n'}`;
  if (!force && key === lastKey && V.update) { V.update(r); return; }
  const sameRoute = key === lastKey;
  lastKey = key;
  const active = document.activeElement;
  const focusId = active && app.contains(active) && active.id;
  const sel = focusId && 'selectionStart' in active ? [active.selectionStart, active.selectionEnd] : null;
  const scrolls = {};
  if (sameRoute) app.querySelectorAll('[data-keep]').forEach(el => { scrolls[el.dataset.keep] = [el.scrollLeft, el.scrollTop]; });

  const sub = V.sub ? V.sub(r) : '';
  app.innerHTML = `
    ${state.backend.demo ? `<div class="demo-bar">Mode demo · data hanya di perangkat ini · <button class="link" data-act="reset-demo">atur ulang</button></div>` : ''}
    <header class="appbar">${V.bar(r)}</header>
    ${sub ? `<div class="subbar">${sub}</div>` : ''}
    <main class="main ${V.mainClass ? V.mainClass(r) : ''}" data-keep="main">${V.body(r)}</main>
    ${V.footer ? V.footer(r) : bottomNav(r)}
    ${V.fab ? V.fab(r) : ''}`;

  app.querySelectorAll('[data-keep]').forEach(el => {
    const s = scrolls[el.dataset.keep];
    if (s) { el.scrollLeft = s[0]; el.scrollTop = s[1]; }
  });
  if (focusId) {
    const el = document.getElementById(focusId);
    if (el) { el.focus(); if (sel) try { el.setSelectionRange(sel[0], sel[1]); } catch { /* */ } }
  }
  if (V.mount) V.mount(r, sameRoute);
  loadThumbs(app);
}

function bottomNav(r) {
  const items = [['beranda', '#/', 'list', 'Kegiatan'], ['papan', '#/papan', 'board', 'Klaster'], ['kalender', '#/kalender', 'calendar', 'Kalender'], ['rekap', '#/rekap', 'chart', 'Rekap']];
  return `<nav class="bottomnav">${items.map(([k, h, ic, l]) => `<a href="${h}" class="${r.view === k ? 'on' : ''}"><span class="bn-ic">${icon(ic)}</span><span>${l}</span></a>`).join('')}</nav>`;
}

function syncBtn() {
  let cls = 'ok', ic = 'cloud';
  if (state.syncing) { cls = 'busy'; ic = 'refresh'; } else if (!state.online) { cls = 'off'; ic = 'cloudoff'; }
  const badge = state.pending ? `<span class="ab-badge">${state.pending}</span>` : '';
  const label = state.syncing ? 'Menyinkron' : !state.online ? `Offline${state.pending ? `, ${state.pending} menunggu` : ''}` : state.pending ? `${state.pending} menunggu dikirim` : 'Tersinkron';
  return `<button class="ab-btn sync ${cls}" data-act="sync" title="${esc(label)}" aria-label="${esc(label)}">${icon(ic)}${badge}</button>`;
}
const periodChip = () => `<button class="period-chip" data-act="period-pick" aria-label="Pilih bulan">${esc(fmtPeriodShort(ui.periode))}${icon('chevD')}</button>`;
const menuBtn = () => `<button class="ab-btn" data-act="menu" aria-label="Menu">${icon('dots', 'dots')}</button>`;
const backBtn = () => `<button class="ab-btn" data-act="back" aria-label="Kembali">${icon('back')}</button>`;
const barTitle = (title, sub) => `<div class="ab-title"><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div>`;

/* ============================ Login ============================ */

function renderLogin() {
  if (app.querySelector('.login')) return;
  const demo = state.backend && state.backend.demo;
  const demoUsers = demo ? [
    ['kapus@demo.id', 'Kepala Puskesmas', 'Admin'], ['bidan@demo.id', 'Bidan Koordinator', 'Admin klaster 2'],
    ['gizi@demo.id', 'Petugas Gizi', 'Staf'], ['dinkes@demo.id', 'Tim Monev Dinkes', 'Pengamat'],
  ] : [];
  app.innerHTML = `
  <div class="login">
    <div class="login-hero"><img src="icons/icon-192.png" alt=""><h1>${esc(APP_NAME)}</h1><p>${esc(APP_SUB)}</p></div>
    <form class="login-card" id="login-form">
      ${state.needLogin ? '<p class="warn-box">Sesi berakhir. Silakan masuk lagi; perubahan yang belum terkirim tetap aman.</p>' : ''}
      <label>Email<input id="lg-email" type="email" autocomplete="username" required value="${esc(state.me ? state.me.email || '' : '')}"></label>
      <label>PIN (6 angka)<input id="lg-pin" type="password" inputmode="numeric" autocomplete="current-password" pattern="\\d{6}" maxlength="6" required></label>
      <button class="btn primary block lg" type="submit">Masuk</button>
      <p class="err" id="lg-err"></p>
      ${demo ? `<div class="demo-users"><p class="muted small">Mode demo — pilih akun contoh (PIN <b>123456</b>):</p>
        ${demoUsers.map(([e, n, r]) => `<button type="button" class="demo-user" data-email="${e}"><b>${n}</b><span>${r}</span></button>`).join('')}</div>` : ''}
    </form>
  </div>`;
  const form = document.getElementById('login-form');
  form.querySelectorAll('[data-email]').forEach(b => b.addEventListener('click', () => {
    document.getElementById('lg-email').value = b.dataset.email;
    document.getElementById('lg-pin').value = '123456';
  }));
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const btn = form.querySelector('button[type=submit]');
    btn.disabled = true; btn.textContent = 'Memeriksa…';
    try {
      await login(document.getElementById('lg-email').value, document.getElementById('lg-pin').value);
      ui.filter = null;
      app.innerHTML = '';
      render(true);
    } catch (err) {
      document.getElementById('lg-err').textContent = err.message;
      btn.disabled = false; btn.textContent = 'Masuk';
    }
  });
}

/* ============================ Daftar kegiatan (layar utama) ============================ */

function lastActivity(c) {
  const items = [
    ...notesOf(c.id).filter(n => n.tipe === 'komentar').map(n => ({ t: n.waktu, txt: `${firstName(userById(n.user_id))}: ${n.isi}` })),
    ...buktiOf(c.id).map(b => ({ t: b.waktu, txt: `${firstName(userById(b.user_id))}: 📷 ${b.keterangan || 'Foto bukti'}` })),
  ].sort((a, z) => (z.t || '').localeCompare(a.t || ''));
  return items[0] ? items[0].txt : '';
}

function sortCards(list) {
  const rank = c => {
    if (flagsOf(c).length && c.status !== 'selesai') return 0;
    return { berjalan: 1, belum: 2, tidak: 2, selesai: 4 }[c.status] ?? 3;
  };
  return [...list].sort((a, z) => rank(a) - rank(z) || (dueOf(a) || '9999').localeCompare(dueOf(z) || '9999') || a.judul.localeCompare(z.judul));
}

function cardItem(c) {
  const b = boardById(c.board_id);
  const f = flagsOf(c);
  const due = dueOf(c);
  const late = f.some(x => x.key === 'telat');
  const names = anggotaIds(c).map(id => firstName(userById(id))).join(', ');
  const sub = lastActivity(c) || names || c.pj || STATUS[c.status].label;
  const warn = f.filter(x => x.key !== 'telat');
  return `<a class="li" href="#/k/${c.id}">
    ${statusAv(c.status)}
    <span class="li-body">
      <span class="li-row"><b class="li-title">${esc(c.judul)}</b><span class="li-time ${late ? 'late' : ''}">${due ? fmtDate(due) : ''}</span></span>
      <span class="li-row"><span class="li-sub"><span class="kl" style="color:${esc(b ? b.warna : '#555')}">${esc(klasterShort(b))}</span> · ${esc(sub)}</span>
        <span class="li-badges">${warn.length ? `<span class="warn-dot" title="${esc(warn.map(x => x.label).join(', '))}">!</span>` : ''}${c.status === 'berjalan' ? `<span class="pct-pill">${Number(c.progres || 0)}%</span>` : ''}</span></span>
    </span>
  </a>`;
}

function summaryCard() {
  const cards = filterCards(D().cards, { search: '' });
  const s = { total: cards.length, belum: 0, berjalan: 0, selesai: 0, tidak: 0, telat: 0 };
  cards.forEach(c => { s[c.status]++; if (flagsOf(c).some(f => f.key === 'telat')) s.telat++; });
  const p = pct(s.selesai, s.total);
  return `<a class="summary" href="#/rekap">
    <span class="ring" style="--p:${p}"><b>${p}%</b></span>
    <span class="sum-body"><b>Ringkasan ${esc(fmtPeriod(ui.periode))}</b>
      <span class="sum-row">${STATUSES.map(st => `<span><i style="background:${st.color}"></i>${s[st.key]} ${st.short}</span>`).join('')}</span>
      ${s.telat ? `<span class="sum-late">${icon('clock')} ${s.telat} lewat tenggat</span>` : ''}
    </span>${icon('chevR', 'muted')}</a>`;
}

const FILTERS = [
  ['saya', 'Tugas saya', c => anggotaIds(c).includes(state.me.id)],
  ['semua', 'Semua', () => true],
  ['perhatian', 'Perlu perhatian', c => flagsOf(c).length > 0],
  ['tidak', 'Tidak terlaksana', c => c.status === 'tidak'],
  ['selesai', 'Selesai', c => c.status === 'selesai'],
];
const currentFilter = () => ui.filter || (state.me.peran === 'admin' ? 'semua' : 'saya');

VIEWS.beranda = {
  bar: () => `<div class="ab-brand"><img src="icons/icon-192.png" alt=""><h1 class="brand">${esc(APP_NAME)}</h1></div>
    <div class="ab-actions">${periodChip()}${syncBtn()}${menuBtn()}</div>`,
  body: () => {
    const base = filterCards(D().cards.filter(c => !ui.klaster || c.board_id === ui.klaster));
    const fk = currentFilter();
    const fn = FILTERS.find(f => f[0] === fk)[2];
    const list = sortCards(base.filter(fn));
    const boards = sortedBoards();
    const emptyMsg = { saya: 'Belum ada tugas untuk Anda di bulan ini.', perhatian: 'Tidak ada yang perlu perhatian. 👍', tidak: 'Tidak ada kegiatan yang tidak terlaksana.', selesai: 'Belum ada kegiatan selesai.', semua: 'Belum ada kegiatan di bulan ini.' }[fk];
    return `<div class="wrap">
      <label class="searchbox">${icon('search')}<input id="q" type="search" placeholder="Cari kegiatan…" value="${esc(ui.search)}" autocomplete="off"></label>
      <div class="chips" data-keep="chips">
        ${FILTERS.map(([k, l, f]) => `<button class="chip ${fk === k ? 'on' : ''}" data-act="filter" data-f="${k}">${l}<span class="chip-n">${base.filter(f).length}</span></button>`).join('')}
        ${boards.length > 1 ? `<select class="chip chip-select ${ui.klaster ? 'on' : ''}" data-act="klaster-sel" aria-label="Klaster"><option value="">Semua klaster</option>${boards.map(b => `<option value="${b.id}" ${ui.klaster === b.id ? 'selected' : ''}>${esc(klasterShort(b))}</option>`).join('')}</select>` : ''}
      </div>
      ${state.me.peran === 'admin' && !ui.search ? summaryCard() : ''}
      <div class="list">${list.map(cardItem).join('') || `<div class="empty">${icon('check', 'big')}<p>${emptyMsg}</p></div>`}</div>
    </div>`;
  },
  fab: () => (canEditAny() ? `<button class="fab" data-act="new-card" aria-label="Kegiatan baru">${icon('plus')}</button>` : ''),
};

/* ============================ Layar kegiatan (gaya chat) ============================ */

function chatBar(c) {
  const b = boardById(c.board_id);
  return `${backBtn()}
    <a class="ab-chat" href="#/k/${c.id}/info">${statusAv(c.status, 'sm')}<span class="ab-title"><h1 class="clamp2">${esc(c.judul)}</h1><p>${esc(klasterShort(b))} · ${esc(fmtPeriod(c.periode))}</p></span></a>
    <div class="ab-actions">${syncBtn()}<a class="ab-btn" href="#/k/${c.id}/info" aria-label="Info kegiatan">${icon('info')}</a></div>`;
}

function statusStrip(c) {
  const ed = canEdit(state.me, c.board_id, D().members);
  const f = flagsOf(c);
  const prog = Number(c.progres || 0);
  return `<div class="strip">
    <div class="seg">${STATUSES.map(s => `<button class="seg-btn ${c.status === s.key ? 'on' : ''}" style="--sc:${s.color}" data-act="card-status" data-status="${s.key}" ${ed ? '' : 'disabled'}>${icon(s.icon)}<span>${s.short}</span></button>`).join('')}</div>
    ${c.status === 'berjalan' ? `<div class="prog-row"><span>Progres</span>
      ${ed ? '<button class="step" data-act="prog" data-d="-10" aria-label="Kurangi progres">−</button>' : ''}
      <span class="prog-bar"><span style="width:${prog}%"></span></span><b>${prog}%</b>
      ${ed ? '<button class="step" data-act="prog" data-d="10" aria-label="Tambah progres">+</button>' : ''}</div>` : ''}
    ${c.status === 'tidak' ? `<div class="tidak-card ${!c.alasan || !c.rencana || !c.tgl_target_baru ? 'incomplete' : ''}">
      <div><b>Alasan:</b> ${esc(c.alasan) || '<i>belum diisi</i>'}</div>
      <div><b>Rencana penyelesaian:</b> ${esc(c.rencana) || '<i>belum diisi</i>'}</div>
      <div><b>Target baru:</b> ${c.tgl_target_baru ? fmtDate(c.tgl_target_baru, true) : '<i>belum diisi</i>'}</div>
      ${ed ? '<button class="btn sm" data-act="edit-tidak">Ubah</button>' : ''}</div>` : ''}
    ${f.filter(x => x.key !== 'rencana').map(x => `<div class="flag-line ${x.key}">${icon(x.key === 'telat' ? 'clock' : 'alert')} ${esc(x.label)}${x.key === 'bukti' && ed ? ' — kirim foto lewat tombol 📷 di bawah' : ''}</div>`).join('')}
  </div>`;
}

function dateKey(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function dayLabel(iso) {
  const key = dateKey(new Date(iso));
  const y = new Date(); y.setDate(y.getDate() - 1);
  return key === todayStr() ? 'Hari ini' : key === dateKey(y) ? 'Kemarin' : fmtDate(key, true);
}

function timelineItems(c) {
  return [
    ...notesOf(c.id).map(n => ({ t: n.waktu, kind: n.tipe, n })),
    ...buktiOf(c.id).map(b => ({ t: b.waktu, kind: 'bukti', b })),
  ].sort((a, z) => (a.t || '').localeCompare(z.t || ''));
}

function timeline(c) {
  const me = state.me;
  const items = timelineItems(c);
  const names = anggotaIds(c).map(id => (userById(id) || {}).nama).filter(Boolean).join(', ');
  let html = `<a class="notice" href="#/k/${c.id}/info">${icon('info')}<span>${c.tgl_target ? `Tenggat <b>${fmtDate(c.tgl_target, true)}</b>` : 'Tenggat belum diisi'}${names ? ` · Penanggung jawab: <b>${esc(names)}</b>` : ''}<br><u>Ketuk untuk detail RPK</u></span></a>`;
  let day = '';
  for (const it of items) {
    const dl = dayLabel(it.t);
    if (dl !== day) { day = dl; html += `<div class="day"><span>${esc(dl)}</span></div>`; }
    if (it.kind === 'aktivitas') {
      html += `<div class="sys"><span>${esc(firstName(userById(it.n.user_id)))} ${esc(it.n.isi)} · ${hhmm(it.t)}</span></div>`;
      continue;
    }
    const uidv = it.kind === 'bukti' ? it.b.user_id : it.n.user_id;
    const mine = uidv === me.id;
    const u = userById(uidv);
    const sender = mine ? '' : `<b class="sender" style="color:${avatarColor(uidv)}">${esc(u ? u.nama : '?')}</b>`;
    if (it.kind === 'bukti') {
      const b = it.b;
      const doc = docKind(b.nama);
      html += `<div class="msg ${mine ? 'out' : 'in'} media">${sender}
        <button class="media-btn" data-act="bukti-view" data-bid="${b.id}" aria-label="${doc ? `Buka ${esc(b.nama)}` : 'Lihat foto'}">${doc ? docTile(b) : `<img data-thumb="${b.id}" alt="Foto bukti">`}</button>
        ${b.keterangan ? `<div class="txt">${esc(b.keterangan)}</div>` : ''}
        <span class="meta">${b._pending ? `${icon('clock')} menunggu sinyal · ` : ''}${doc && b.ukuran ? `${fmtSize(b.ukuran)} · ` : ''}${hhmm(b.waktu)}</span></div>`;
    } else {
      html += `<div class="msg ${mine ? 'out' : 'in'}">${sender}<div class="txt">${esc(it.n.isi).replace(/\n/g, '<br>')}</div><span class="meta">${hhmm(it.t)}</span></div>`;
    }
  }
  if (!items.length) html += '<div class="sys"><span>Belum ada catatan. Kirim foto kegiatan atau tulis perkembangan di bawah.</span></div>';
  return html;
}

const chatSig = c => `${c.diubah}|${c.status}|${c.progres}|${c.judul}|${timelineItems(c).map(i => (i.n || i.b).id + (i.b && i.b._pending ? 'p' : '')).join(',')}`;

VIEWS.k = {
  bar: r => {
    const c = cardById(r.id);
    if (!c) return `${backBtn()}${barTitle('Kegiatan')}`;
    if (r.sub === 'info') return `${backBtn()}${barTitle('Info kegiatan', esc(klasterShort(boardById(c.board_id))))}`;
    return chatBar(c);
  },
  sub: r => {
    const c = cardById(r.id);
    return c && r.sub !== 'info' ? `<div id="strip">${statusStrip(c)}</div>` : '';
  },
  mainClass: r => (r.sub === 'info' ? 'info-main' : 'chat-main'),
  body: r => {
    const c = cardById(r.id);
    if (!c) return `<div class="empty">${icon('archive', 'big')}<p>Kegiatan tidak ditemukan atau sudah diarsipkan.</p><a class="btn" href="#/">Kembali</a></div>`;
    if (r.sub === 'info') return infoBody(c);
    return `<div class="chat" id="chat">${timeline(c)}</div>`;
  },
  footer: r => {
    const c = cardById(r.id);
    if (!c || r.sub === 'info') return '';
    const ed = canEdit(state.me, c.board_id, D().members);
    return `<form class="composer ${ed ? 'can-photo' : ''}" id="composer">
      <div class="cbox">
        ${ed ? `<button type="button" class="cbtn" id="b-attach" aria-label="${canManageBoard(state.me, c.board_id, D().members) ? 'Lampirkan foto atau dokumen final' : 'Lampirkan foto dari galeri'}">${icon('clip')}</button><input type="file" id="f-attach" accept="image/*" multiple hidden>${canManageBoard(state.me, c.board_id, D().members) ? `<input type="file" id="f-doc" accept="${DOC_ACCEPT}" multiple hidden>` : ''}` : ''}
        <textarea id="msg" rows="1" placeholder="${ed ? 'Tulis perkembangan…' : 'Tulis catatan…'}"></textarea>
        ${ed ? `<label class="cbtn cam" aria-label="Ambil foto">${icon('camera')}<input type="file" id="f-cam" accept="image/*" capture="environment" hidden></label>` : ''}
      </div>
      <button class="send" type="submit" aria-label="Kirim">${icon('send')}</button>
    </form>`;
  },
  mount: (r, sameRoute) => {
    const c = cardById(r.id);
    if (!c) return;
    if (r.sub === 'info') { mountInfo(c); return; }
    VIEWS.k.sig = chatSig(c);
    const main = app.querySelector('.main');
    if (!sameRoute) requestAnimationFrame(() => { main.scrollTop = main.scrollHeight; });
    const form = document.getElementById('composer');
    const ta = document.getElementById('msg');
    const grow = () => { ta.style.height = 'auto'; ta.style.height = `${Math.min(ta.scrollHeight, 120)}px`; form.classList.toggle('has-text', !!ta.value.trim()); };
    ta.addEventListener('input', grow);
    ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && finePointer()) { e.preventDefault(); form.requestSubmit(); } });
    form.addEventListener('submit', e => {
      e.preventDefault();
      const isi = ta.value.trim();
      if (!isi) return;
      dispatch('note.add', { id: uid('n'), kartu_id: c.id, isi });
      ta.value = ''; grow();
    });
    const battach = document.getElementById('b-attach');
    if (battach) battach.addEventListener('click', () => {
      const fdoc = document.getElementById('f-doc');
      if (!fdoc) { document.getElementById('f-attach').click(); return; }
      openSheet('<h3>Lampirkan</h3>', [
        { label: 'Foto dari galeri', icon: 'camera', run: () => document.getElementById('f-attach').click() },
        { label: 'Dokumen final (PDF, Word, Excel · maks 10 MB)', icon: 'file', color: '#2563eb', run: () => fdoc.click() },
      ]);
    });
    for (const id of ['f-attach', 'f-cam', 'f-doc']) {
      const inp = document.getElementById(id);
      if (inp) inp.addEventListener('change', () => {
        const files = [...inp.files];
        inp.value = '';
        if (!files.length) return;
        const cap = ta.value.trim();
        ta.value = ''; grow();
        uploadFiles(c.id, files, cap);
      });
    }
  },
  update: r => {
    const c = cardById(r.id);
    if (!c) { render(true); return; }
    if (r.sub === 'info') { updateInfo(c); return; }
    const sb = app.querySelector('.appbar .sync');
    if (sb) sb.outerHTML = syncBtn();
    const sig = chatSig(c);
    if (sig === VIEWS.k.sig) return;
    VIEWS.k.sig = sig;
    app.querySelector('.appbar').innerHTML = chatBar(c);
    document.getElementById('strip').innerHTML = statusStrip(c);
    const main = app.querySelector('.main');
    const atBottom = main.scrollHeight - main.scrollTop - main.clientHeight < 150;
    document.getElementById('chat').innerHTML = timeline(c);
    loadThumbs(app);
    if (atBottom) requestAnimationFrame(() => { main.scrollTop = main.scrollHeight; });
  },
};

/* ---------- Info kegiatan ---------- */

function infoBody(c) {
  const me = state.me;
  const ed = canEdit(me, c.board_id, D().members);
  const manage = canManageBoard(me, c.board_id, D().members);
  const ro = ed ? '' : 'readonly disabled';
  const b = boardById(c.board_id);
  const jenisList = [...new Set(D().cards.map(x => x.jenis_upaya).filter(Boolean))].sort();
  const editBoards = sortedBoards().filter(x => canEdit(me, x.id, D().members));
  return `<div class="wrap info">
    <section class="card center">
      ${statusAv(c.status, 'lg')}
      <textarea class="title-input" data-field="judul" rows="2" ${ro} aria-label="Nama kegiatan">${esc(c.judul)}</textarea>
      <p class="muted">${esc(b ? b.nama : '')} · ${esc(STATUS[c.status].label)}</p>
    </section>
    <section class="card"><h3>Jadwal</h3>
      <label>Bulan kegiatan<input type="month" data-field="periode" value="${esc(c.periode)}" ${ro}></label>
      <div class="two"><label>Tanggal mulai<input type="date" data-field="tgl_mulai" value="${esc(c.tgl_mulai)}" ${ro}></label>
      <label>Tenggat<input type="date" data-field="tgl_target" value="${esc(c.tgl_target)}" ${ro}></label></div>
    </section>
    <section class="card"><h3>Penanggung jawab</h3><div id="info-members" class="member-chips"></div></section>
    <section class="card"><h3>Jenis upaya kesehatan</h3><input data-field="jenis_upaya" list="jenis-list" value="${esc(c.jenis_upaya)}" ${ro} placeholder="mis. Pelayanan kesehatan gizi masyarakat" aria-label="Jenis upaya">
      <datalist id="jenis-list">${jenisList.map(j => `<option value="${esc(j)}">`).join('')}</datalist>
      ${c.bidang || c.no_rpk ? `<p class="muted small rpk-pos">${c.bidang ? `Bidang <b>${esc(c.bidang)}</b>` : ''}${c.bidang && c.no_rpk ? ' · ' : ''}${c.no_rpk ? `No. ${esc(c.no_rpk)} di RPK` : ''}</p>` : ''}</section>
    <section class="card"><details><summary><h3>Detail RPK</h3><span class="muted small">${c.anggaran !== '' && c.anggaran !== undefined ? `anggaran ${esc(formatRp(c.anggaran))} setahun · ` : ''}tujuan, sasaran, indikator</span></summary>
      ${RPK_FIELDS.map(([k, l]) => `<label>${l}<textarea data-field="${k}" rows="${k === 'rincian_anggaran' ? Math.min(6, Math.max(2, String(c[k] || '').split('\n').length + 1)) : 2}" ${ro}>${esc(c[k])}</textarea></label>`).join('')}
      ${c.anggaran !== '' && c.anggaran !== undefined ? `<p class="small">Jumlah rincian anggaran: <b>${esc(formatRp(c.anggaran))}</b> (setahun, sesuai RPK — bukan per bulan)</p>` : ''}</details></section>
    <section class="card"><h3>Dokumen final <span id="doc-n" class="muted"></span></h3>
      <div id="info-docs" class="doc-list"></div>
      ${manage ? `<label class="btn block primary doc-up">${icon('upload')}<span>Unggah dokumen final</span><input type="file" id="info-doc" accept="${DOC_ACCEPT}" multiple hidden></label>
      <p class="muted small">PDF, Word (.docx), Excel (.xlsx) · maks 10 MB per berkas. Hanya admin klaster yang bisa mengunggah dan menghapus dokumen.</p>` : '<p class="muted small">Dokumen final diunggah oleh admin klaster.</p>'}</section>
    <section class="card"><h3>Foto bukti <span id="media-n" class="muted"></span></h3><div id="info-media" class="media-grid"></div></section>
    ${ed ? `<section class="card actions">
      <button class="row-btn" data-act="card-copy">${icon('copy')}<span>Salin ke bulan lain<small>untuk kegiatan rutin</small></span></button>
      ${editBoards.length > 1 ? `<label class="row-btn">${icon('board')}<span>Pindah klaster<select id="info-move">${editBoards.map(x => `<option value="${x.id}" ${x.id === c.board_id ? 'selected' : ''}>${esc(x.nama)}</option>`).join('')}</select></span></label>` : ''}
      ${manage ? `<button class="row-btn danger" data-act="card-archive">${icon('archive')}<span>Arsipkan kegiatan<small>disembunyikan, data tetap ada di Google Sheet</small></span></button>` : ''}
    </section>` : ''}
    <p class="muted small center" id="info-meta"></p>
  </div>`;
}

function mountInfo(c) {
  const main = app.querySelector('.main');
  main.addEventListener('change', e => {
    const f = e.target.dataset.field;
    if (!f || !canEdit(state.me, c.board_id, D().members)) return;
    let v = e.target.value;
    const cur = cardById(c.id);
    if (!cur) return;
    if (f === 'judul') { v = v.trim(); if (!v) { e.target.value = cur.judul; return; } }
    if (String(cur[f] ?? '') === String(v)) return;
    dispatch('card.save', { id: c.id, [f]: v });
    toast('Tersimpan ✓', 'info');
  });
  const idoc = document.getElementById('info-doc');
  if (idoc) idoc.addEventListener('change', () => { const fs = [...idoc.files]; idoc.value = ''; if (fs.length) uploadFiles(c.id, fs, 'Dokumen final'); });
  const mv = document.getElementById('info-move');
  if (mv) mv.addEventListener('change', () => {
    const nb = mv.value;
    dispatch('card.save', { id: c.id, board_id: nb, urutan: maxUrutan(nb, cardById(c.id).status) + 1000,
      _log: { id: uid('n'), isi: `memindahkan kegiatan ke "${boardById(nb).nama}"` } });
    toast('Dipindahkan ✓', 'info');
  });
  updateInfo(c);
}

function updateInfo(c) {
  const ed = canEdit(state.me, c.board_id, D().members);
  app.querySelectorAll('.info [data-field]').forEach(el => {
    if (el === document.activeElement) return;
    const v = c[el.dataset.field] ?? '';
    if (el.value !== String(v)) el.value = v;
  });
  const ids = anggotaIds(c);
  const pool = membersOf(c.board_id).filter(m => m.peran !== 'pengamat' && (userById(m.user_id) || {}).peran !== 'pengamat').map(m => m.user_id);
  const cand = [...new Set([...pool, ...ids])].map(userById).filter(Boolean);
  document.getElementById('info-members').innerHTML = cand.map(u => `<button class="mchip ${ids.includes(u.id) ? 'on' : ''}" data-act="card-member" data-uid="${u.id}" ${ed ? '' : 'disabled'}>${avatar(u.id, 'xs')}${esc(u.nama)}${ids.includes(u.id) ? icon('check') : ''}</button>`).join('') || '<p class="muted small">Belum ada anggota di klaster ini.</p>';
  const all = buktiOf(c.id);
  const manage = canManageBoard(state.me, c.board_id, D().members);
  const docs = all.filter(b => isDocName(b.nama)), bukti = all.filter(b => !isDocName(b.nama));
  const total = docs.reduce((a, b) => a + (Number(b.ukuran) || 0), 0);
  document.getElementById('doc-n').textContent = docs.length ? `(${docs.length}${total ? ` · ${fmtSize(total)}` : ''})` : '';
  document.getElementById('info-docs').innerHTML = docs.map(b => { const u = userById(b.user_id); return `<div class="doc-row">
    <button class="doc-open" data-act="bukti-view" data-bid="${b.id}" aria-label="Buka ${esc(b.nama)}">${docTile(b, false)}<span class="doc-meta"><b>${esc(b.nama)}</b>
      <span class="muted small">${b.ukuran ? `${fmtSize(b.ukuran)} · ` : ''}${esc(u ? u.nama : '')} · ${b._pending ? 'menunggu sinyal' : fmtTime(b.waktu)}</span></span></button>
    ${manage ? `<button class="mg-del" data-act="bukti-del" data-bid="${b.id}" aria-label="Hapus ${esc(b.nama)}">${icon('trash')}</button>` : ''}</div>`; }).join('') || '<p class="muted small">Belum ada dokumen final.</p>';
  document.getElementById('media-n').textContent = bukti.length ? `(${bukti.length})` : '';
  document.getElementById('info-media').innerHTML = bukti.map(b => `<div class="mg">
    <button class="mg-img" data-act="bukti-view" data-bid="${b.id}" aria-label="Lihat foto"><img data-thumb="${b.id}" alt=""></button>
    ${ed ? `<button class="mg-del" data-act="bukti-del" data-bid="${b.id}" aria-label="Hapus foto">${icon('trash')}</button>` : ''}</div>`).join('') || '<p class="muted small">Belum ada foto. Kirim dari layar kegiatan lewat tombol 📷.</p>';
  loadThumbs(app);
  const by = userById(c.dibuat_oleh), ub = userById(c.diubah_oleh);
  document.getElementById('info-meta').innerHTML = `Dibuat ${by ? `oleh ${esc(by.nama)} ` : ''}${fmtTime(c.dibuat)} · Diubah ${ub ? `oleh ${esc(ub.nama)} ` : ''}${fmtTime(c.diubah)}`;
}

/* ============================ Klaster (papan) ============================ */

function boardStats(bid, periode = ui.periode) {
  const cards = filterCards(D().cards.filter(c => c.board_id === bid), { periode, search: '' });
  const s = { total: cards.length, belum: 0, berjalan: 0, selesai: 0, tidak: 0, telat: 0 };
  cards.forEach(c => { s[c.status]++; if (flagsOf(c).some(f => f.key === 'telat')) s.telat++; });
  return s;
}
function stackBar(s) {
  if (!s.total) return '<span class="stack empty-stack"></span>';
  return `<span class="stack">${STATUSES.map(st => (s[st.key] ? `<span style="width:${(s[st.key] / s.total) * 100}%;background:${st.color}"></span>` : '')).join('')}</span>`;
}

function boardItem(b) {
  const s = boardStats(b.id);
  const role = boardRole(state.me, b.id, D().members);
  return `<a class="li" href="#/papan/${b.id}">${boardAv(b)}
    <span class="li-body">
      <span class="li-row"><b class="li-title">${esc(b.nama)}</b>${s.telat ? `<span class="li-time late">${s.telat} telat</span>` : ''}</span>
      <span class="li-row"><span class="li-sub">${s.total} kegiatan · ${pct(s.selesai, s.total)}% selesai · ${esc(ROLE_LABEL[role] || '')}</span></span>
      ${stackBar(s)}
    </span></a>`;
}

VIEWS.papan = {
  bar: r => {
    if (!r.id) return `${barTitle('Klaster', esc(fmtPeriod(ui.periode)))}<div class="ab-actions">${periodChip()}${syncBtn()}${menuBtn()}</div>`;
    const b = boardById(r.id);
    if (!b) return `${backBtn()}${barTitle('Klaster')}`;
    const manage = canManageBoard(state.me, b.id, D().members);
    return `${backBtn()}${boardAv(b, 'sm')}${barTitle(esc(b.nama), `${membersOf(b.id).length} anggota · ${esc(fmtPeriod(ui.periode))}`)}
      <div class="ab-actions">${periodChip()}${manage ? `<button class="ab-btn" data-act="board-settings" data-id="${b.id}" aria-label="Kelola klaster">${icon('sliders')}</button>` : ''}</div>`;
  },
  sub: r => {
    if (!r.id || wide()) return '';
    const b = boardById(r.id);
    if (!b) return '';
    const cards = filterCards(D().cards.filter(c => c.board_id === b.id));
    const tab = ui.boardTab[b.id] || 'belum';
    return `<div class="tabs">${STATUSES.map(s => `<button class="tab ${tab === s.key ? 'on' : ''}" data-act="tab" data-status="${s.key}" style="--sc:${s.color}">${s.short}<span>${cards.filter(c => c.status === s.key).length}</span></button>`).join('')}</div>`;
  },
  mainClass: r => (r.id && wide() ? 'board-main' : ''),
  body: r => {
    if (!r.id) {
      return `<div class="wrap"><div class="list">${sortedBoards().map(boardItem).join('') || `<div class="empty">${icon('board', 'big')}<p>Anda belum menjadi anggota klaster mana pun. Hubungi admin.</p></div>`}</div>
        ${state.me.peran === 'admin' ? '<p class="hint">Buka klaster lalu ketuk ⚙ untuk mengatur anggota dan mengimpor RPK dari Excel.</p>' : ''}</div>`;
    }
    const b = boardById(r.id);
    if (!b) return '<div class="empty"><p>Klaster tidak ditemukan atau Anda bukan anggotanya.</p><a class="btn" href="#/papan">Kembali</a></div>';
    const ed = canEdit(state.me, b.id, D().members);
    const cards = filterCards(D().cards.filter(c => c.board_id === b.id));
    const obs = !ed ? `<div class="info-bar">${icon('eye')}<span>Anda <b>pengamat</b> di klaster ini: bisa melihat dan menulis catatan.</span></div>` : '';
    if (wide()) {
      return `${obs}<div class="board-cols" data-keep="cols">${STATUSES.map(st => {
        const list = cards.filter(c => c.status === st.key).sort((a, z) => Number(a.urutan || 0) - Number(z.urutan || 0));
        return `<section class="col" data-status="${st.key}"><header class="col-head"><span class="dot" style="background:${st.color}"></span><h2>${st.label}</h2><span class="count">${list.length}</span></header>
          <div class="col-body">${list.map(c => kcard(c, ed)).join('')}${!list.length ? '<div class="col-empty">Kosong</div>' : ''}</div>
          ${ed ? `<div class="composer-col" data-status="${st.key}"><button class="add-card" data-act="compose" data-status="${st.key}">${icon('plus')} Tambah kegiatan</button></div>` : ''}</section>`;
      }).join('')}</div>`;
    }
    const tab = ui.boardTab[b.id] || 'belum';
    const list = cards.filter(c => c.status === tab).sort((a, z) => Number(a.urutan || 0) - Number(z.urutan || 0));
    return `<div class="wrap">${obs}<div class="kc-list">${list.map(c => kcard(c, ed)).join('') || `<div class="empty small-empty"><p>Tidak ada kegiatan "${STATUS[tab].label}".</p></div>`}</div>
      ${ed && list.length ? '<p class="hint">Tekan lama sebuah kegiatan untuk memindahkan statusnya.</p>' : ''}</div>`;
  },
  fab: r => {
    if (r.id) return canEdit(state.me, r.id, D().members) && !wide() ? `<button class="fab" data-act="new-card" data-board="${r.id}" aria-label="Kegiatan baru">${icon('plus')}</button>` : '';
    return state.me.peran === 'admin' ? `<button class="fab" data-act="board-new" aria-label="Klaster baru">${icon('plus')}</button>` : '';
  },
  mount: r => {
    if (!r.id) return;
    const root = app.querySelector('.board-cols, .kc-list');
    if (root) setupDnD(root, wide());
  },
};

function kcard(c, editable) {
  const nb = buktiOf(c.id).length;
  const nn = notesOf(c.id).filter(n => n.tipe === 'komentar').length;
  const flags = flagsOf(c);
  const due = dueOf(c);
  const late = flags.some(f => f.key === 'telat');
  const prog = Number(c.progres || 0);
  return `<article class="kcard" data-id="${c.id}" ${editable ? 'data-drag="1"' : ''} tabindex="0" style="--sc:${STATUS[c.status].color}">
    ${c.jenis_upaya ? `<div class="kc-label">${esc(c.jenis_upaya)}</div>` : ''}
    <div class="kc-title">${esc(c.judul)}</div>
    ${c.status === 'berjalan' ? `<div class="kc-prog"><span style="width:${prog}%"></span></div>` : ''}
    <div class="kc-foot"><div class="kc-badges">
      ${due ? `<span class="badge ${late ? 'late' : c.status === 'selesai' ? 'done' : ''}">${icon('clock')}${fmtDate(due)}</span>` : ''}
      ${nb ? `<span class="badge">${icon('camera')}${nb}</span>` : ''}
      ${nn ? `<span class="badge">${icon('msg')}${nn}</span>` : ''}
      ${flags.filter(f => f.key !== 'telat').map(f => `<span class="badge warn" title="${esc(f.label)}">${icon('alert')}${f.key === 'bukti' ? 'Bukti' : 'Rencana'}</span>`).join('')}
    </div><div class="kc-members">${anggotaIds(c).slice(0, 3).map(id => avatar(id, 'xs')).join('')}</div></div>
  </article>`;
}

/* ---------- Seret & lepas (layar lebar) / tekan lama = pilihan pindah (HP) ---------- */

let drag = null;
document.addEventListener('touchmove', e => { if (ui.dragging) e.preventDefault(); }, { passive: false });

function setupDnD(root, columns) {
  root.addEventListener('contextmenu', e => { if (e.target.closest('.kcard')) e.preventDefault(); });
  root.addEventListener('pointerdown', e => {
    const el = e.target.closest('.kcard[data-drag]');
    if (!el || e.button > 0) return;
    const sx = e.clientX, sy = e.clientY;
    const longPress = e.pointerType !== 'mouse' || !columns;
    let started = false, timer = null;
    const move = ev => {
      if (!started) {
        const dist = Math.hypot(ev.clientX - sx, ev.clientY - sy);
        if (longPress) { if (dist > 10) cleanup(); return; }
        if (dist < 6) return;
        started = true; dragStart(el, sx, sy);
      }
      ev.preventDefault();
      dragMove(ev.clientX, ev.clientY);
    };
    const up = () => { const s = started; cleanup(); if (s) dragEnd(); };
    const cancel = () => { const s = started; cleanup(); if (s) dragEnd(true); };
    function cleanup() {
      clearTimeout(timer);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
    }
    if (longPress) {
      timer = setTimeout(() => {
        cleanup();
        justDragged = true; setTimeout(() => { justDragged = false; }, 500);
        if (navigator.vibrate) navigator.vibrate(15);
        moveSheet(cardById(el.dataset.id));
      }, 450);
    }
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
  });
}

function dragStart(el, x, y) {
  ui.dragging = true;
  const r = el.getBoundingClientRect();
  const ghost = el.cloneNode(true);
  ghost.classList.add('ghost');
  Object.assign(ghost.style, { width: `${r.width}px`, left: `${r.left}px`, top: `${r.top}px` });
  document.body.appendChild(ghost);
  const ph = document.createElement('div');
  ph.className = 'kplaceholder';
  ph.style.height = `${r.height}px`;
  el.after(ph);
  el.classList.add('dragging-src');
  drag = { el, ghost, ph, dx: x - r.left, dy: y - r.top, x, y, from: el.closest('.col').dataset.status };
  drag.timer = setInterval(autoScroll, 16);
  document.body.classList.add('is-dragging');
}
function dragMove(x, y) {
  if (!drag) return;
  drag.x = x; drag.y = y;
  drag.ghost.style.left = `${x - drag.dx}px`;
  drag.ghost.style.top = `${y - drag.dy}px`;
  const under = document.elementFromPoint(x, y);
  const col = under && under.closest('.col');
  if (!col) return;
  const body = col.querySelector('.col-body');
  const cards = [...body.querySelectorAll('.kcard:not(.dragging-src)')];
  const before = cards.find(c => { const r = c.getBoundingClientRect(); return y < r.top + r.height / 2; });
  if (before) body.insertBefore(drag.ph, before); else body.appendChild(drag.ph);
  const empty = body.querySelector('.col-empty');
  if (empty) empty.remove();
}
function autoScroll() {
  if (!drag) return;
  const cols = app.querySelector('.board-cols');
  if (cols) {
    const r = cols.getBoundingClientRect();
    if (drag.x < r.left + 50) cols.scrollLeft -= 14; else if (drag.x > r.right - 50) cols.scrollLeft += 14;
  }
  const under = document.elementFromPoint(drag.x, drag.y);
  const body = under && under.closest('.col') && under.closest('.col').querySelector('.col-body');
  if (body) {
    const r = body.getBoundingClientRect();
    if (drag.y < r.top + 40) body.scrollTop -= 10; else if (drag.y > r.bottom - 40) body.scrollTop += 10;
  }
}
function dragEnd(cancelled) {
  if (!drag) return;
  const { el, ghost, ph, from } = drag;
  clearInterval(drag.timer);
  const col = ph.closest('.col');
  const to = col ? col.dataset.status : from;
  const prev = ph.previousElementSibling && ph.previousElementSibling.matches('.kcard') ? cardById(ph.previousElementSibling.dataset.id) : null;
  const next = ph.nextElementSibling && ph.nextElementSibling.matches('.kcard') ? cardById(ph.nextElementSibling.dataset.id) : null;
  ghost.remove(); ph.remove(); el.classList.remove('dragging-src');
  document.body.classList.remove('is-dragging');
  drag = null; ui.dragging = false;
  justDragged = true; setTimeout(() => { justDragged = false; }, 50);
  const card = cardById(el.dataset.id);
  if (cancelled || !card) { render(true); return; }
  const pu = prev ? Number(prev.urutan || 0) : null;
  const nu = next ? Number(next.urutan || 0) : null;
  const urutan = pu !== null && nu !== null ? (pu + nu) / 2 : pu !== null ? pu + 1000 : nu !== null ? nu - 1000 : 1000;
  if (to !== card.status) changeStatus(card, to, { urutan });
  else if (urutan !== Number(card.urutan)) dispatch('card.save', { id: card.id, urutan });
  else render(true);
}

function moveSheet(c) {
  if (!c) return;
  openSheet(`<p class="sheet-title">${esc(c.judul)}</p><p class="muted small center">Pindahkan ke:</p>`,
    STATUSES.filter(s => s.key !== c.status).map(s => ({ label: s.label, icon: s.icon, color: s.color, run: () => changeStatus(cardById(c.id), s.key) }))
      .concat([{ label: 'Buka kegiatan', icon: 'msg', run: () => go(`#/k/${c.id}`) }]));
}

/* ---------- Ubah status ---------- */

function maxUrutan(bid, status) {
  return D().cards.filter(c => c.board_id === bid && c.status === status).reduce((m, c) => Math.max(m, Number(c.urutan || 0)), 0);
}

function changeStatus(card, to, extra = {}) {
  if (!card || card.status === to) return;
  const from = card.status;
  const patch = { id: card.id, status: to, urutan: maxUrutan(card.board_id, to) + 1000,
    _log: { id: uid('n'), isi: `mengubah status: ${STATUS[from].short} → ${STATUS[to].short}` } };
  if (to === 'selesai') patch.progres = 100;
  if (to === 'berjalan' && Number(card.progres || 0) === 0) patch.progres = 10;
  Object.assign(patch, extra);
  if (to === 'tidak' && (!card.alasan || !card.rencana || !card.tgl_target_baru)) {
    tidakDialog(card, vals => dispatch('card.save', { ...patch, ...vals }), () => render(true));
    return;
  }
  dispatch('card.save', patch);
  if (to === 'selesai' && !buktiOf(card.id).length) toast('Selesai 👍 Jangan lupa kirim foto bukti kegiatan.', 'info');
}

function tidakDialog(card, onSave, onCancel) {
  openDialog(`
    <h3>${icon('alert')} Kegiatan tidak terlaksana</h3>
    <p class="muted small">${esc(card.judul)}</p>
    <label>Alasan tidak terlaksana *<textarea name="alasan" rows="3" required>${esc(card.alasan || '')}</textarea></label>
    <label>Rencana penyelesaian *<textarea name="rencana" rows="3" required>${esc(card.rencana || '')}</textarea></label>
    <label>Tanggal target baru *<input type="date" name="tgl_target_baru" required value="${esc(card.tgl_target_baru || '')}"></label>
    <div class="dlg-actions"><button type="button" class="btn" data-close>Batal</button><button class="btn danger" type="submit">Simpan</button></div>`,
  form => onSave(Object.fromEntries(new FormData(form))), onCancel);
}

/* ---------- Tambah kegiatan ---------- */

function newCardDialog(boardId, status = 'belum') {
  const boards = sortedBoards().filter(b => canEdit(state.me, b.id, D().members));
  if (!boards.length) return;
  const sel = boardId || ui.klaster || boards[0].id;
  openDialog(`
    <h3>${icon('plus')} Kegiatan baru</h3>
    <label>Nama kegiatan *<input name="judul" required placeholder="mis. Posyandu Balita Desa A"></label>
    <label>Klaster<select name="board_id">${boards.map(b => `<option value="${b.id}" ${b.id === sel ? 'selected' : ''}>${esc(b.nama)}</option>`).join('')}</select></label>
    <div class="two"><label>Bulan<input type="month" name="periode" value="${esc(ui.periode || thisPeriod())}" required></label>
    <label>Tenggat<input type="date" name="tgl_target"></label></div>
    <div class="dlg-actions"><button type="button" class="btn" data-close>Batal</button><button class="btn primary" type="submit">Simpan</button></div>`,
  async form => {
    const fd = Object.fromEntries(new FormData(form));
    const id = uid('k');
    await dispatch('card.save', { id, board_id: fd.board_id, judul: fd.judul.trim(), periode: fd.periode, tgl_target: fd.tgl_target,
      status, progres: status === 'selesai' ? 100 : 0, urutan: maxUrutan(fd.board_id, status) + 1000, anggota: state.me.id });
    setTimeout(() => go(`#/k/${id}`), 0);
  });
}

function openComposer(btn) {
  const wrap = btn.closest('.composer-col');
  const status = wrap.dataset.status;
  const bid = parseRoute().id;
  wrap.innerHTML = `<form class="composer-form"><textarea rows="2" placeholder="Nama kegiatan…" required></textarea>
    <div class="row"><button class="btn primary sm" type="submit">Tambah</button><button type="button" class="ab-btn dark" data-cancel aria-label="Batal">${icon('x')}</button></div></form>`;
  const form = wrap.querySelector('form');
  const ta = form.querySelector('textarea');
  ta.focus();
  ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } if (e.key === 'Escape') render(true); });
  form.querySelector('[data-cancel]').addEventListener('click', () => render(true));
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const judul = ta.value.trim();
    if (!judul) return;
    await dispatch('card.save', { id: uid('k'), board_id: bid, judul, status, periode: ui.periode || thisPeriod(),
      progres: status === 'selesai' ? 100 : 0, urutan: maxUrutan(bid, status) + 1000, anggota: state.me.id });
    const again = app.querySelector(`.composer-col[data-status="${status}"] [data-act=compose]`);
    if (again) openComposer(again);
  });
}

/* ---------- Foto & berkas bukti ---------- */

// Dokumen yang boleh dilampirkan (selain foto). Batas 10 MB per berkas: kiriman jadi ±13 MB setelah base64.
const DOC_TYPES = {
  pdf: { mime: 'application/pdf', label: 'PDF', color: '#b91c1c' },
  docx: { mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', label: 'Word', color: '#2563eb' },
  xlsx: { mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', label: 'Excel', color: '#15803d' },
};
const DOC_MAX = 10 * 1024 * 1024;
const docKind = name => { const m = /\.([a-z0-9]+)$/i.exec(name || ''); return m && DOC_TYPES[m[1].toLowerCase()] ? m[1].toLowerCase() : null; };
const docTile = (b, withName = true) => { const k = DOC_TYPES[docKind(b.nama)]; return `<span class="pdf doc" style="--dc:${k.color}">${icon('file')}<b>${k.label}</b>${withName ? `<span>${esc(b.nama)}</span>` : ''}</span>`; };
const DOC_ACCEPT = Object.keys(DOC_TYPES).map(k => `.${k},${DOC_TYPES[k].mime}`).join(',');

async function imageToBase64(file, maxDim, quality) {
  let src;
  try { src = await createImageBitmap(file); } catch {
    src = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
  }
  const s = Math.min(1, maxDim / Math.max(src.width, src.height));
  const cv = document.createElement('canvas');
  cv.width = Math.round(src.width * s); cv.height = Math.round(src.height * s);
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.drawImage(src, 0, 0, cv.width, cv.height);
  return cv.toDataURL('image/jpeg', quality).split(',')[1];
}
const fileToBase64 = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(f); });

async function uploadFiles(cardId, list, keterangan) {
  let n = 0;
  for (const f of list) {
    try {
      let full, thumb = '', mime = 'image/jpeg', nama = f.name;
      const kind = docKind(f.name) || Object.keys(DOC_TYPES).find(k => DOC_TYPES[k].mime === f.type);
      const card = cardById(cardId);
      if (kind && !(card && canManageBoard(state.me, card.board_id, D().members))) {
        toast(`${f.name}: dokumen final hanya bisa diunggah admin klaster. Kirim foto saja, atau minta admin klaster mengunggah dokumennya.`, 'error'); continue;
      }
      if (kind) {
        if (f.size > DOC_MAX) { toast(`${f.name}: ${(f.size / 1048576).toFixed(1)} MB, maksimal 10 MB per berkas. Untuk Word bergambar, simpan sebagai PDF agar lebih kecil.`, 'error'); continue; }
        if (!f.size) { toast(`${f.name}: berkas kosong`, 'error'); continue; }
        full = await fileToBase64(f); mime = DOC_TYPES[kind].mime;
        if (!docKind(nama)) nama = `${nama}.${kind}`;
      } else if (/\.(doc|xls|ppt|pptx)$/i.test(f.name)) {
        toast(`${f.name}: format lama/belum didukung. Simpan ulang sebagai .docx, .xlsx, atau PDF.`, 'error'); continue;
      } else if (f.type.startsWith('image/')) {
        // cukup jelas untuk bukti, sekitar separuh ukuran sebelumnya (hemat kuota HP dan ruang Drive)
        full = await imageToBase64(f, 1280, 0.72);
        thumb = await imageToBase64(f, 400, 0.65);
        nama = `${f.name.replace(/\.\w+$/, '')}.jpg`;
      } else { toast(`${f.name}: jenis berkas tidak didukung`, 'error'); continue; }
      const ukuran = kind ? f.size : Math.floor(full.replace(/=+$/, '').length * 3 / 4);
      await dispatch('bukti.add', { id: uid('bk'), kartu_id: cardId, nama, keterangan, mime, full, thumb, ukuran });
      n++;
    } catch { toast(`Gagal memproses ${f.name}`, 'error'); }
  }
  if (n) toast(state.online ? 'Berkas terkirim ✓' : 'Berkas disimpan di HP, dikirim otomatis saat ada sinyal.', 'info');
}

function loadThumbs(root) {
  for (const img of root.querySelectorAll('img[data-thumb]:not([data-loading])')) {
    img.dataset.loading = '1';
    getFile(img.dataset.thumb, 'thumb').then(f => {
      if (f) img.src = `data:${f.mime};base64,${f.data}`;
      else { img.alt = 'Belum tersedia offline'; img.classList.add('missing'); }
    });
  }
}

async function viewBukti(bid) {
  const bk = D().bukti.find(b => b.id === bid);
  if (!bk) return;
  const box = document.createElement('div');
  box.className = 'lightbox';
  box.innerHTML = `<button class="ab-btn lb-close" aria-label="Tutup">${icon('x')}</button><div class="lb-body"><div class="spinner"></div></div><div class="lb-cap">${esc(bk.keterangan || bk.nama)}<br><small>${esc((userById(bk.user_id) || {}).nama || '')} · ${fmtTime(bk.waktu)}</small></div>`;
  box.addEventListener('click', e => { if (e.target === box || e.target.closest('.lb-close')) box.remove(); });
  document.body.appendChild(box);
  const f = (!bk._pending && await getFile(bid, 'full')) || await getFile(bid, 'thumb');
  const body = box.querySelector('.lb-body');
  if (!f) { body.innerHTML = `<p>${docKind(bk.nama) ? 'Berkas' : 'Foto'} belum tersedia offline.</p>`; return; }
  const kind = docKind(bk.nama);
  if (kind || !/^image\//.test(f.mime)) {
    const blob = await (await fetch(`data:${f.mime};base64,${f.data}`)).blob();
    const url = URL.createObjectURL(blob);
    const k = DOC_TYPES[kind] || { label: 'Berkas', color: '#475569' };
    body.innerHTML = `<div class="doc-view">${docTile(bk)}<span class="muted small">${blob.size >= 1048576 ? `${(blob.size / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(blob.size / 1024))} KB`}</span>
      ${kind === 'pdf' ? `<a class="btn primary" href="${url}" target="_blank" rel="noopener">${icon('file')} Buka PDF</a>` : ''}
      <a class="btn ${kind === 'pdf' ? '' : 'primary'}" href="${url}" download="${esc(bk.nama)}">${icon('download')} Unduh ${k.label}</a>
      ${kind && kind !== 'pdf' ? `<span class="muted small">Dibuka dengan ${kind === 'docx' ? 'Word / Google Dokumen' : 'Excel / Google Spreadsheet'} di HP.</span>` : ''}</div>`;
  } else body.innerHTML = `<img src="data:${f.mime};base64,${f.data}" alt="">`;
}

function copyDialog(c) {
  const year = (c.periode || thisPeriod()).slice(0, 4);
  openDialog(`
    <h3>${icon('copy')} Salin ke bulan lain</h3>
    <p class="muted small">Untuk kegiatan rutin. Salinan dimulai dengan status <b>Belum</b>; detail RPK dan penanggung jawab ikut disalin.</p>
    <label>Tahun<input type="number" name="tahun" value="${year}" min="2020" max="2100"></label>
    <div class="month-grid">${BULAN_NAMA.map((m, i) => {
      const p = `${year}-${String(i + 1).padStart(2, '0')}`;
      return `<label class="mcheck"><input type="checkbox" name="bulan" value="${i + 1}" ${p === c.periode ? 'disabled' : ''}>${m.slice(0, 3)}</label>`;
    }).join('')}</div>
    <div class="dlg-actions"><button type="button" class="btn" data-close>Batal</button><button class="btn primary" type="submit">Salin</button></div>`,
  form => {
    const fd = new FormData(form);
    const y = fd.get('tahun');
    const months = fd.getAll('bulan');
    if (!months.length) { toast('Pilih minimal satu bulan', 'error'); return false; }
    const day = c.tgl_target ? Number(c.tgl_target.slice(8, 10)) : null;
    months.forEach(m => {
      const p = `${y}-${String(m).padStart(2, '0')}`;
      const last = new Date(Number(y), Number(m), 0).getDate();
      const copy = { ...c };
      ['id', 'dibuat', 'dibuat_oleh', 'diubah', 'diubah_oleh'].forEach(k => delete copy[k]);
      dispatch('card.save', { ...copy, id: uid('k'), periode: p, status: 'belum', progres: 0, alasan: '', rencana: '',
        tgl_target_baru: '', tgl_mulai: '', tgl_target: day ? `${p}-${String(Math.min(day, last)).padStart(2, '0')}` : '',
        urutan: maxUrutan(c.board_id, 'belum') + 1000 });
    });
    toast(`Disalin ke ${months.length} bulan`, 'info');
  });
}

/* ============================ Kalender ============================ */

VIEWS.kalender = {
  bar: () => `${barTitle('Kalender', esc(fmtPeriod(ui.periode || thisPeriod())))}<div class="ab-actions">${syncBtn()}${menuBtn()}</div>`,
  body: () => {
    const p = ui.periode || thisPeriod();
    const [y, m] = p.split('-').map(Number);
    const days = new Date(y, m, 0).getDate();
    const offset = (new Date(y, m - 1, 1).getDay() + 6) % 7;
    const boards = sortedBoards();
    const pool = D().cards.filter(c => !ui.calBoard || c.board_id === ui.calBoard);
    const cards = filterCards(pool, { periode: '', search: '' });
    const byDay = {};
    cards.forEach(c => { const d = dueOf(c); if (d && d.startsWith(p)) (byDay[Number(d.slice(8, 10))] ||= []).push(c); });
    const undated = filterCards(pool, { periode: p, search: '' }).filter(c => !dueOf(c));
    const today = todayStr();
    if (ui.calDay && ui.calDay > days) ui.calDay = null;
    const cells = [];
    for (let i = 0; i < offset; i++) cells.push('<div class="cal-cell pad"></div>');
    for (let d = 1; d <= days; d++) {
      const ds = `${p}-${String(d).padStart(2, '0')}`;
      const list = byDay[d] || [];
      cells.push(`<button class="cal-cell ${ds === today ? 'today' : ''} ${ui.calDay === d ? 'sel' : ''}" data-act="cal-day" data-day="${d}" aria-label="${d}, ${list.length} kegiatan">
        <span class="cal-num">${d}</span>
        <span class="cal-items">${list.slice(0, 2).map(c => `<span class="cal-chip" style="--sc:${STATUS[c.status].color}">${esc(c.judul)}</span>`).join('')}${list.length > 2 ? `<span class="cal-more">+${list.length - 2}</span>` : ''}</span>
        <span class="cal-dots">${list.slice(0, 4).map(c => `<i style="background:${STATUS[c.status].color}"></i>`).join('')}</span>
      </button>`);
    }
    const sel = ui.calDay ? sortCards(byDay[ui.calDay] || []) : null;
    return `<div class="wrap">
      ${boards.length > 1 ? `<div class="chips"><select class="chip chip-select ${ui.calBoard ? 'on' : ''}" data-act="cal-board-sel" aria-label="Klaster"><option value="">Semua klaster</option>${boards.map(b => `<option value="${b.id}" ${ui.calBoard === b.id ? 'selected' : ''}>${esc(b.nama)}</option>`).join('')}</select></div>` : ''}
      <div class="card cal-card">
        <div class="cal-nav"><button class="ab-btn dark" data-act="period" data-n="-1" aria-label="Bulan sebelumnya">${icon('chevL')}</button><b>${esc(fmtPeriod(p))}</b><button class="ab-btn dark" data-act="period" data-n="1" aria-label="Bulan berikutnya">${icon('chevR')}</button></div>
        <div class="cal">${['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map(d => `<div class="cal-dow">${d}</div>`).join('')}${cells.join('')}</div>
        <div class="legend">${STATUSES.map(s => `<span><i style="background:${s.color}"></i>${s.short}</span>`).join('')}</div>
      </div>
      ${sel ? `<h2 class="sec">${fmtDate(`${p}-${String(ui.calDay).padStart(2, '0')}`, true)}</h2><div class="list">${sel.map(cardItem).join('') || '<div class="empty small-empty"><p>Tidak ada kegiatan.</p></div>'}</div>`
    : '<p class="hint">Ketuk tanggal untuk melihat kegiatannya. Tanggal = tenggat kegiatan.</p>'}
      ${undated.length ? `<h2 class="sec">Belum ada tanggal <span class="sec-n">${undated.length}</span></h2><div class="list">${sortCards(undated).map(cardItem).join('')}</div>` : ''}
    </div>`;
  },
};

/* ============================ Rekap ============================ */

// Urutan seperti dokumen RPK: bidang (urutan muncul) → No jenis upaya → urutan kartu.
function rpkOrder(cards) {
  const bOrder = {};
  return [...cards].sort((a, z) => {
    const nb = x => (x.bidang ? (bOrder[x.bidang] ??= Object.keys(bOrder).length) : 999);
    return (Number(a.no_rpk) || 999) - (Number(z.no_rpk) || 999) || nb(a) - nb(z) || (a.periode || '').localeCompare(z.periode || '') || Number(a.urutan || 0) - Number(z.urutan || 0);
  });
}
function upayaStats(cards) {
  const groups = [];
  rpkOrder(cards.filter(c => c.jenis_upaya)).forEach(c => {
    const k = `${c.bidang}|${c.jenis_upaya}`;
    let g = groups.find(x => x.k === k);
    if (!g) groups.push(g = { k, bidang: c.bidang, no: c.no_rpk, jenis: c.jenis_upaya, total: 0, selesai: 0, berjalan: 0, tidak: 0, belum: 0 });
    g.total++; g[c.status]++;
  });
  return groups;
}

function rekapData() {
  const boards = sortedBoards();
  const cards = filterCards(D().cards, { search: '' });
  const rows = boards.map(b => ({ b, s: boardStats(b.id) }));
  const tot = { total: 0, belum: 0, berjalan: 0, selesai: 0, tidak: 0, telat: 0 };
  rows.forEach(({ s }) => Object.keys(tot).forEach(k => { tot[k] += s[k] || 0; }));
  const tidak = cards.filter(c => c.status === 'tidak');
  const telat = cards.filter(c => flagsOf(c).some(f => f.key === 'telat'));
  const noBukti = cards.filter(c => c.status === 'selesai' && !buktiOf(c.id).length);
  const people = {};
  cards.forEach(c => anggotaIds(c).forEach(id => {
    const p = (people[id] ||= { total: 0, selesai: 0, tidak: 0, telat: 0, berjalan: 0 });
    p.total++; if (c.status === 'selesai') p.selesai++; if (c.status === 'tidak') p.tidak++; if (c.status === 'berjalan') p.berjalan++;
    if (flagsOf(c).some(f => f.key === 'telat')) p.telat++;
  }));
  return { rows, tot, tidak, telat, noBukti, people, cards };
}

VIEWS.rekap = {
  bar: () => `${barTitle('Rekap', esc(fmtPeriod(ui.periode)))}<div class="ab-actions">${periodChip()}${syncBtn()}${menuBtn()}</div>`,
  body: () => {
    const { rows, tot, tidak, telat, noBukti, people, cards } = rekapData();
    const p = pct(tot.selesai, tot.total);
    const none = t => `<div class="empty small-empty"><p>${t}</p></div>`;
    const sec = (title, n) => `<h2 class="sec">${title}${n !== undefined ? ` <span class="sec-n">${n}</span>` : ''}</h2>`;
    return `<div class="wrap rekap">
      <div class="print-only print-head"><h1>${esc(APP_NAME)}</h1><p>Rekap progres RPK · ${esc(fmtPeriod(ui.periode))}</p></div>
      <section class="card hero">
        <span class="ring big" style="--p:${p}"><b>${p}%</b><small>selesai</small></span>
        <div class="hero-body"><b>${tot.total} kegiatan</b><span class="muted">${esc(fmtPeriod(ui.periode))}</span>
          ${tot.telat ? `<span class="sum-late">${icon('clock')} ${tot.telat} lewat tenggat</span>` : '<span class="muted small">Tidak ada yang lewat tenggat</span>'}</div>
      </section>
      <div class="tiles">${STATUSES.map(s => `<button class="tile" style="--sc:${s.color}" data-act="goto-filter" data-f="${s.key === 'tidak' ? 'tidak' : s.key === 'selesai' ? 'selesai' : 'semua'}"><b>${tot[s.key]}</b><span>${s.label}</span></button>`).join('')}</div>
      ${sec('Per klaster')}<div class="list">${rows.map(({ b, s }) => `<a class="li" href="#/papan/${b.id}">${boardAv(b)}<span class="li-body">
        <span class="li-row"><b class="li-title">${esc(b.nama)}</b><span class="li-time strong">${pct(s.selesai, s.total)}%</span></span>
        <span class="li-row"><span class="li-sub">${s.total} keg · ${s.selesai} selesai · ${s.berjalan} berjalan · ${s.tidak} tidak${s.telat ? ` · <span class="late">${s.telat} telat</span>` : ''}</span></span>${stackBar(s)}</span></a>`).join('')}</div>
      ${(() => { const ug = upayaStats(cards); if (!ug.length) return ''; let lastB = null; return `${sec('Per jenis upaya (urutan RPK)', ug.length)}<div class="list upaya-list">${ug.map(g => {
        const head = g.bidang !== lastB && g.bidang ? `<div class="upaya-bidang">${esc(g.bidang)}</div>` : ''; lastB = g.bidang;
        return `${head}<div class="li static"><span class="li-body"><span class="li-row"><b class="li-title">${g.no ? esc(g.no) + '. ' : ''}${esc(g.jenis)}</b><span class="li-time strong">${pct(g.selesai, g.total)}%</span></span>
          <span class="li-row"><span class="li-sub">${g.total} keg · ${g.selesai} selesai · ${g.berjalan} berjalan · ${g.tidak} tidak</span></span>${stackBar(g)}</span></div>`; }).join('')}</div>`; })()}
      ${(() => { // Dokumen final bulan ini — untuk admin, agar ukuran unggahan terpantau
        const me = state.me;
        if (!rows.some(({ b }) => canManageBoard(me, b.id, D().members))) return '';
        const ids = new Set(cards.map(x => x.id));
        const docs = D().bukti.filter(b => ids.has(b.kartu_id) && isDocName(b.nama));
        const byB = rows.filter(({ b }) => canManageBoard(me, b.id, D().members)).map(({ b }) => {
          const list = docs.filter(d => (cardById(d.kartu_id) || {}).board_id === b.id);
          return { b, n: list.length, size: list.reduce((a, d) => a + (Number(d.ukuran) || 0), 0) };
        });
        const tot = byB.reduce((a, x) => a + x.size, 0), n = byB.reduce((a, x) => a + x.n, 0);
        const unknown = docs.filter(d => !d.ukuran).length;
        return `${sec('Dokumen final bulan ini', n)}<div class="list">${byB.map(x => `<div class="li static">${boardAv(x.b)}<span class="li-body"><span class="li-row"><b class="li-title">${esc(x.b.nama)}</b><span class="li-time strong">${x.size ? fmtSize(x.size) : '–'}</span></span>
          <span class="li-row"><span class="li-sub">${x.n} dokumen</span></span></span></div>`).join('')}</div>
          <p class="hint">Total ${n} dokumen · ${tot ? fmtSize(tot) : '0 KB'} bulan ini${unknown ? ` (${unknown} dokumen lama tanpa catatan ukuran)` : ''}. Penyimpanan Google Drive gratis: 15 GB (dipakai bersama foto).</p>`;
      })()}
      ${sec('Tidak terlaksana & rencana penyelesaian', tidak.length)}${tidak.length ? tidak.map(c => `<a class="rk-card ${!c.rencana || !c.tgl_target_baru ? 'incomplete' : ''}" href="#/k/${c.id}">
        <b>${esc(c.judul)}</b><span class="muted small">${esc(klasterShort(boardById(c.board_id)))} · ${esc(anggotaIds(c).map(id => (userById(id) || {}).nama).filter(Boolean).join(', ') || c.pj)}</span>
        <span><b>Alasan:</b> ${esc(c.alasan) || '<i>belum diisi</i>'}</span><span><b>Rencana:</b> ${esc(c.rencana) || '<i>belum diisi</i>'}</span>
        <span><b>Target baru:</b> ${c.tgl_target_baru ? fmtDate(c.tgl_target_baru, true) : '<i>belum diisi</i>'}</span></a>`).join('') : none('Tidak ada.')}
      ${sec('Lewat tenggat', telat.length)}${telat.length ? `<div class="list">${sortCards(telat).map(cardItem).join('')}</div>` : none('Tidak ada.')}
      ${sec('Selesai tanpa bukti foto', noBukti.length)}${noBukti.length ? `<div class="list">${noBukti.map(cardItem).join('')}</div>` : none('Semua kegiatan selesai sudah ada buktinya.')}
      ${sec('Per petugas')}<div class="list">${Object.entries(people).sort((a, z) => z[1].total - a[1].total).map(([id, q]) => {
        const u = userById(id) || { nama: '?', jabatan: '' };
        const pp = pct(q.selesai, q.total);
        return `<div class="li static">${avatar(id)}<span class="li-body"><span class="li-row"><b class="li-title">${esc(u.nama)}</b><span class="li-time strong">${pp}%</span></span>
          <span class="li-row"><span class="li-sub">${esc(u.jabatan)} · ${q.selesai}/${q.total} selesai${q.tidak ? ` · ${q.tidak} tidak` : ''}${q.telat ? ` · <span class="late">${q.telat} telat</span>` : ''}</span></span>
          <span class="bar"><span style="width:${pp}%"></span></span></span></div>`;
      }).join('') || none('Belum ada kegiatan dengan penanggung jawab.')}</div>
      <div class="rk-actions no-print"><button class="btn" data-act="print">${icon('printer')} Cetak / PDF</button><button class="btn" data-act="csv">${icon('download')} Unduh Excel (CSV)</button></div>
      <p class="muted small print-only">Dicetak ${fmtDate(todayStr(), true)} dari aplikasi ${esc(APP_NAME)}.</p>
    </div>`;
  },
};

function downloadCsv() {
  const { cards } = rekapData();
  const head = ['Klaster', 'Periode', 'Bidang', 'No', 'Jenis Upaya Kesehatan', 'Kegiatan', 'Sasaran', 'Target', 'PJ (RPK)', 'Penanggung Jawab', 'Status', 'Progres (%)', 'Tenggat',
    'Alasan Tidak Terlaksana', 'Rencana Penyelesaian', 'Tanggal Target Baru', 'Jumlah Bukti', 'Catatan Terakhir', 'Sumber Anggaran', 'Anggaran Setahun (RPK)'];
  const q = v => `"${String(v ?? '').replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`;
  const lines = [head.map(q).join(';')];
  rpkOrder(cards).forEach(c => {
    const last = notesOf(c.id).filter(n => n.tipe === 'komentar').sort((a, z) => (z.waktu || '').localeCompare(a.waktu || ''))[0];
    lines.push([(boardById(c.board_id) || {}).nama, c.periode, c.bidang, c.no_rpk, c.jenis_upaya, c.judul, c.sasaran, c.target, c.pj,
      anggotaIds(c).map(id => (userById(id) || {}).nama).filter(Boolean).join(', '), STATUS[c.status].label, c.progres,
      c.tgl_target, c.alasan, c.rencana, c.tgl_target_baru, buktiOf(c.id).length, last ? last.isi : '', c.sumber_anggaran, c.anggaran].map(q).join(';'));
  });
  const blob = new Blob([`\ufeff${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `rekap-rpk-${ui.periode || 'semua'}.csv`;
  a.click();
}

/* ============================ Pengguna (admin) ============================ */

VIEWS.pengguna = {
  bar: () => `${backBtn()}${barTitle('Pengguna', `${D().users.filter(u => u.aktif === 'ya').length} dari ${MAX_USERS} aktif`)}`,
  body: () => {
    if (state.me.peran !== 'admin') return '<div class="empty"><p>Hanya admin.</p></div>';
    const users = [...D().users].sort((a, b) => (a.aktif === b.aktif ? a.nama.localeCompare(b.nama) : a.aktif === 'ya' ? -1 : 1));
    return `<div class="wrap">
      <div class="info-bar">${icon('users')}<span><b>Admin</b>: semua klaster & pengguna. <b>Anggota</b>: mengubah kegiatan di klaster yang diikuti. <b>Pengamat</b>: hanya melihat & menulis catatan.</span></div>
      <div class="list">${users.map(u => {
        const n = D().members.filter(m => m.user_id === u.id).length;
        return `<button class="li ${u.aktif === 'ya' ? '' : 'inactive'}" data-act="user-edit" data-uid="${u.id}">${avatar(u.id)}<span class="li-body">
          <span class="li-row"><b class="li-title">${esc(u.nama)}</b><span class="role-tag">${esc(ROLE_LABEL[u.peran])}</span></span>
          <span class="li-row"><span class="li-sub">${esc(u.jabatan || '')} · ${u.peran === 'admin' ? 'semua klaster' : `${n} klaster`}${u.aktif === 'ya' ? '' : ' · nonaktif'}</span></span></span></button>`;
      }).join('')}</div></div>`;
  },
  fab: () => (state.me.peran === 'admin' && D().users.filter(u => u.aktif === 'ya').length < MAX_USERS ? `<button class="fab" data-act="user-new" aria-label="Tambah pengguna">${icon('plus')}</button>` : ''),
  footer: () => '',
};

function userDialog(u) {
  const isNew = !u;
  u = u || { nama: '', email: '', jabatan: '', peran: 'anggota', aktif: 'ya' };
  const dlg = openDialog(`
    <h3>${isNew ? 'Tambah pengguna' : 'Ubah pengguna'}</h3>
    <label>Nama lengkap *<input name="nama" required value="${esc(u.nama)}"></label>
    <label>Email *<input name="email" type="email" required value="${esc(u.email || '')}"></label>
    <label>Jabatan<input name="jabatan" value="${esc(u.jabatan)}" placeholder="mis. Petugas Gizi"></label>
    <label>Peran<select name="peran">${['admin', 'anggota', 'pengamat'].map(r => `<option value="${r}" ${u.peran === r ? 'selected' : ''}>${ROLE_LABEL[r]}</option>`).join('')}</select></label>
    <label class="toggle"><input type="checkbox" name="aktif" ${u.aktif === 'ya' ? 'checked' : ''}> Aktif</label>
    <label>${isNew ? 'PIN awal (6 angka) *' : 'Setel ulang PIN (kosongkan bila tidak diubah)'}
      <span class="row"><input name="pin" inputmode="numeric" pattern="\\d{6}" maxlength="6" ${isNew ? 'required' : ''}><button type="button" class="btn sm" data-rand>Acak</button></span></label>
    <p class="muted small">Sampaikan email dan PIN langsung kepada pengguna. PIN bisa diganti sendiri dari menu ⋮.</p>
    <div class="dlg-actions"><button type="button" class="btn" data-close>Batal</button><button class="btn primary" type="submit">Simpan</button></div>`,
  async form => {
    const fd = Object.fromEntries(new FormData(form));
    const res = await adminCall('saveUser', { user: { id: u.id, nama: fd.nama.trim(), email: fd.email, jabatan: fd.jabatan, peran: fd.peran, aktif: fd.aktif ? 'ya' : 'tidak', pin: fd.pin } });
    toast(`Tersimpan: ${res.user.nama}${fd.pin ? ` · PIN ${fd.pin}` : ''}`, 'info');
  });
  dlg.querySelector('[data-rand]').addEventListener('click', () => { dlg.querySelector('[name=pin]').value = String(Math.floor(100000 + Math.random() * 900000)); });
}

/* ============================ Kelola klaster ============================ */

function boardDialog(b) {
  const isNew = !b;
  b = b || { nama: '', deskripsi: '', warna: BOARD_COLORS[D().boards.length % BOARD_COLORS.length] };
  const mems = isNew ? [] : membersOf(b.id);
  const nonMembers = D().users.filter(u => u.aktif === 'ya' && u.peran !== 'admin' && !mems.some(m => m.user_id === u.id));
  const dlg = openDialog(`
    <h3>${isNew ? 'Klaster baru' : 'Kelola klaster'}</h3>
    <label>Nama klaster *<input name="nama" required value="${esc(b.nama)}"></label>
    <label>Deskripsi<input name="deskripsi" value="${esc(b.deskripsi)}"></label>
    <div class="colors">${BOARD_COLORS.map(c => `<label class="swatch" style="--c:${c}"><input type="radio" name="warna" value="${c}" ${b.warna === c ? 'checked' : ''}></label>`).join('')}</div>
    ${isNew ? '' : `
    <h4>Anggota klaster</h4>
    <p class="muted small">Admin otomatis bisa mengakses semua klaster.</p>
    <div class="mem-list">${mems.map(m => { const u = userById(m.user_id) || { nama: '?' }; return `<div class="mem-row">${avatar(m.user_id, 'sm')}<span>${esc(u.nama)}<br><span class="muted small">${esc(u.jabatan || '')}</span></span>
      <select data-mem="${m.user_id}" aria-label="Peran ${esc(u.nama)}">${['admin', 'anggota', 'pengamat'].map(r => `<option value="${r}" ${m.peran === r ? 'selected' : ''}>${ROLE_LABEL[r]}</option>`).join('')}<option value="">— Keluarkan —</option></select></div>`; }).join('') || '<p class="muted small">Belum ada anggota.</p>'}</div>
    ${nonMembers.length ? `<div class="add-mem"><select id="new-mem" aria-label="Pilih pengguna"><option value="">+ Tambah anggota…</option>${nonMembers.map(u => `<option value="${u.id}">${esc(u.nama)}${u.peran === 'pengamat' ? ' (pengamat)' : ''}</option>`).join('')}</select>
      <div class="row"><select id="new-mem-role" aria-label="Peran"><option value="anggota">Anggota</option><option value="admin">Admin klaster</option><option value="pengamat">Pengamat</option></select><button type="button" class="btn sm" data-add-mem>Tambah</button></div></div>` : ''}
    <h4>Impor kegiatan dari RPK (Excel)</h4>
    <button type="button" class="btn block" data-import>${icon('upload')}<span>Impor RPK dari file Excel…</span></button>
    <button type="button" class="btn block danger-ghost" data-archive>${icon('archive')}<span>Arsipkan klaster</span></button>`}
    <div class="dlg-actions"><button type="button" class="btn" data-close>Tutup</button><button class="btn primary" type="submit">Simpan</button></div>`,
  async form => {
    const fd = Object.fromEntries(new FormData(form));
    await adminCall('saveBoard', { board: { id: b.id, nama: fd.nama.trim(), deskripsi: fd.deskripsi, warna: fd.warna || b.warna } });
    toast('Klaster tersimpan', 'info');
  });
  dlg.querySelectorAll('[data-mem]').forEach(sel => sel.addEventListener('change', async () => {
    try { await adminCall('setMember', { board_id: b.id, user_id: sel.dataset.mem, peran: sel.value }); toast('Anggota diperbarui', 'info'); if (!sel.value) { closeDialog(); boardDialog(boardById(b.id)); } } catch (e) { toast(e.message, 'error'); }
  }));
  const addBtn = dlg.querySelector('[data-add-mem]');
  if (addBtn) addBtn.addEventListener('click', async () => {
    const uidv = dlg.querySelector('#new-mem').value;
    if (!uidv) return;
    try { await adminCall('setMember', { board_id: b.id, user_id: uidv, peran: dlg.querySelector('#new-mem-role').value }); closeDialog(); boardDialog(boardById(b.id)); } catch (e) { toast(e.message, 'error'); }
  });
  const imp = dlg.querySelector('[data-import]');
  if (imp) imp.addEventListener('click', () => { closeDialog(); importDialog(b); });
  const arc = dlg.querySelector('[data-archive]');
  if (arc) arc.addEventListener('click', async () => {
    if (!confirm(`Arsipkan klaster "${b.nama}"? Klaster dan kegiatannya disembunyikan (data tetap ada di Google Sheet).`)) return;
    try { await adminCall('saveBoard', { board: { id: b.id, arsip: 'ya' } }); closeDialog(); go('#/papan'); } catch (e) { toast(e.message, 'error'); }
  });
}

function parseTSV(text) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch;
    } else if (ch === '"' && cell === '') q = true;
    else if (ch === '\t') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

// Field RPK yang disalin dari file ke kartu (impor ulang memperbarui field ini saja).
const RPK_COPY = ['jenis_upaya', 'judul', 'tujuan', 'sasaran', 'target', 'pj', 'waktu', 'kebutuhan_sd', 'rincian_anggaran',
  'sumber_anggaran', 'lintas_sektor', 'indikator_output', 'indikator_outcome', 'bidang', 'no_rpk', 'anggaran', 'kode_rpk'];
const boardForKlaster = (n, boards) => boards.find(b => new RegExp(`klaster\\s*${n}\\b`, 'i').test(b.nama));
const rpkCardId = (kode, y, m) => `k_rpk_${y}${String(m).padStart(2, '0')}_${kode}`;

/** Impor RPK dari file Excel (.xlsx) atau tempelan; kegiatan dibagi ke klaster per jenis upaya. */
function importDialog(defBoard) {
  const boards = sortedBoards().filter(x => canEdit(state.me, x.id, D().members));
  if (!boards.length) { toast('Anda belum menjadi admin/anggota klaster mana pun', 'error'); return; }
  if (!['rpk2', 'rpk3'].includes(D().fitur)) {
    toast(state.online === false ? 'Impor RPK perlu internet sekali untuk memeriksa versi server. Coba lagi saat online.'
      : 'Server (Apps Script) belum diperbarui. Admin: tempel Code.gs terbaru di Apps Script lalu Terapkan → Versi baru, kemudian coba lagi.', 'error');
    sync();
    return;
  }
  const st = { wb: null, sheet: null, fileName: '', res: null, map: {}, months: null, year: null };
  const dlg = openDialog(`
    <h3>${icon('upload')} Impor RPK dari Excel</h3>
    <p class="muted small">Pilih file Excel RPK (.xlsx). Kolom dikenali dari judul kolom (No, Klaster, Jenis Upaya, Kegiatan, Tujuan, Sasaran,
      Target, Penanggung Jawab, Waktu Pelaksanaan, Kebutuhan Sumber Daya, Rincian Anggaran, Sumber Anggaran, Lintas Sektor, Indikator Kerja).
      Sel gabungan dan baris rincian anggaran tambahan ikut terbaca.</p>
    <label class="btn block file-pick">${icon('upload')}<span id="imp-fname">Pilih file Excel…</span><input type="file" id="imp-file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden></label>
    <details class="imp-paste"><summary class="muted small">atau tempel tabel dari Excel</summary>
      <textarea id="imp-tsv" rows="4" placeholder="Blok tabel RPK di Excel (boleh beserta judul kolom), salin, lalu tempel di sini…" class="mono"></textarea></details>
    <div id="imp-body"></div>
    <div class="dlg-actions"><button type="button" class="btn" data-close>Batal</button><button class="btn primary" type="submit" id="imp-go" disabled>Impor</button></div>`,
  async () => {
    const plan = buildPlan();
    if (!plan) return false;
    if (!plan.ops.length) { toast(plan.unmapped.length ? 'Tidak ada kegiatan untuk klaster Anda di file ini' : 'Tidak ada perubahan — semua kegiatan sudah sama dengan file', 'info'); return true; }
    if (plan.ops.length > 1500) throw new Error(`Terlalu banyak (${plan.ops.length}). Maksimal 1.500 per impor — kurangi bulan.`);
    await dispatchMany(plan.ops);
    toast(`${plan.created} kegiatan dibuat${plan.updated ? `, ${plan.updated} diperbarui` : ''}. Dikirim ke server bertahap.`, 'info');
    go(plan.firstBoard ? `#/papan/${plan.firstBoard}` : '#/');
  });

  const body = dlg.querySelector('#imp-body');
  const groupKey = it => `${it.bidang}|${it.jenis_upaya}`;

  function analyse() {
    const res = st.res;
    st.year = st.year || res.year || Number((ui.periode || thisPeriod()).slice(0, 4));
    if (!st.months) {
      const u = new Set(); res.items.forEach(it => it.months.forEach(m => u.add(m)));
      st.months = u.size ? [...u] : [Number((ui.periode || thisPeriod()).slice(5, 7))];
    }
    res.items.forEach(it => {
      const k = groupKey(it);
      if (st.map[k] !== undefined) return;
      const n = it.klaster_no || suggestKlaster(it.jenis_upaya, it.bidang);
      // Klaster bernomor yang bukan milik pengguna ini (mis. admin klaster lain) → dilewati, jangan dimasukkan ke klaster sendiri.
      const b = n ? boardForKlaster(n, boards) : (defBoard && boards.find(x => x.id === defBoard.id));
      st.map[k] = b ? b.id : '';
      st.src = st.src || {};
      st.src[k] = n && !b ? 'lain' : it.klaster_no ? 'file' : n ? 'usulan' : '';
    });
  }

  function buildPlan() {
    const res = st.res;
    if (!res || !res.items.length) return null;
    const ops = [], unmapped = new Set();
    let created = 0, updated = 0, same = 0, firstBoard = '';
    const urut = {};
    for (const it of res.items) {
      const bid = st.map[groupKey(it)];
      if (!bid) { unmapped.add(it.jenis_upaya || '(tanpa jenis upaya)'); continue; }
      const months = st.months.filter(m => !it.months.length || it.months.includes(m)).sort((a, z) => a - z);
      const f = {};
      RPK_COPY.forEach(k => { f[k] = String(it[k === 'no_rpk' ? 'no' : k] ?? ''); });
      for (const m of months) {
        const id = rpkCardId(it.kode_rpk, st.year, m);
        const cur = cardById(id);
        if (cur) {
          const diff = Object.fromEntries(Object.entries(f).filter(([k, v]) => String(cur[k] ?? '') !== v));
          if (!Object.keys(diff).length) { same++; continue; }
          ops.push(['card.save', { id, ...diff, _impor: 1 }]); updated++;
        } else {
          urut[bid] = (urut[bid] ?? maxUrutan(bid, 'belum')) + 1000;
          ops.push(['card.save', { id, ...f, board_id: bid, periode: `${st.year}-${String(m).padStart(2, '0')}`, status: 'belum', progres: 0, urutan: urut[bid], _impor: 1 }]);
          created++; firstBoard = firstBoard || bid;
        }
      }
    }
    return { ops, created, updated, same, unmapped: [...unmapped], firstBoard };
  }

  function draw() {
    const res = st.res;
    const goBtn = dlg.querySelector('#imp-go');
    if (!res) { body.innerHTML = ''; goBtn.disabled = true; return; }
    if (!res.items.length) {
      body.innerHTML = `<p class="err">Tidak ada kegiatan yang terbaca${st.sheet ? ` di lembar "${esc(st.sheet.name)}"` : ''}. Pastikan ada kolom berjudul "KEGIATAN".</p>${sheetSel()}`;
      goBtn.disabled = true; return;
    }
    analyse();
    const plan = buildPlan();
    const groups = [];
    res.items.forEach(it => { const k = groupKey(it); let g = groups.find(x => x.k === k); if (!g) groups.push(g = { k, it, n: 0, total: 0 }); g.n++; g.total += Number(it.anggaran) || 0; });
    const bidang = [...new Set(res.items.map(it => it.bidang).filter(Boolean))];
    const total = res.items.reduce((a, it) => a + (Number(it.anggaran) || 0), 0);
    const anyWaktu = res.items.some(it => it.months.length);
    const W = res.warnings;
    body.innerHTML = `
      ${sheetSel()}
      <div class="imp-sum">
        <div class="imp-sum-n">${res.items.length} kegiatan · ${groups.length} jenis upaya</div>
        ${bidang.length ? `<div class="small">Bidang: ${bidang.map(esc).join(', ')}</div>` : ''}
        <div class="muted small">${esc(res.title || st.fileName)}</div>
        ${total ? `<div class="small">Total rincian anggaran: <b>${formatRp(total)}</b> (setahun)</div>` : ''}
      </div>
      <h4>Klaster tujuan per jenis upaya</h4>
      <p class="muted small">Diambil dari kolom Klaster bila terisi; bila kosong, diusulkan otomatis — periksa dan ubah bila perlu. Admin klaster hanya bisa mengimpor ke klasternya sendiri; jenis upaya klaster lain dilewati.</p>
      <div class="imp-groups">${groups.map(g => `<div class="imp-g">
        <span class="imp-g-t"><b>${esc(g.it.no ? g.it.no + '. ' : '')}${esc(g.it.jenis_upaya || '(tanpa jenis upaya)')}</b>
          <span class="muted small">${esc(g.it.bidang || '')}${g.it.bidang ? ' · ' : ''}${g.n} kegiatan${g.total ? ' · ' + formatRp(g.total) : ''}${st.src[g.k] ? ` · <i>${st.src[g.k] === 'file' ? 'klaster dari file' : st.src[g.k] === 'lain' ? 'milik klaster lain — dilewati' : 'usulan'}</i>` : ''}</span></span>
        <select data-map="${esc(g.k)}" aria-label="Klaster untuk ${esc(g.it.jenis_upaya)}"><option value="">— lewati (tidak diimpor) —</option>${boards.map(b => `<option value="${b.id}" ${st.map[g.k] === b.id ? 'selected' : ''}>${esc(b.nama)}</option>`).join('')}</select></div>`).join('')}</div>
      <h4>Bulan</h4>
      <p class="muted small">${anyWaktu ? 'Dicentang sesuai kolom Waktu Pelaksanaan. Tiap kegiatan dibuat satu kartu per bulan pelaksanaannya.' : 'File tidak punya kolom Waktu Pelaksanaan (mis. RUK) — pilih bulannya.'}</p>
      <label>Tahun <input type="number" id="imp-year" value="${st.year}" min="2020" max="2100" class="inline-num"></label>
      <div class="month-grid">${BULAN_NAMA.map((m, i) => `<label class="mcheck"><input type="checkbox" data-month="${i + 1}" ${st.months.includes(i + 1) ? 'checked' : ''}>${m.slice(0, 3)}</label>`).join('')}</div>
      ${W.length ? `<details class="imp-warn" ${W.length <= 6 ? 'open' : ''}><summary><b>Perlu diperiksa di file (${W.length})</b> <span class="muted small">— tetap diimpor apa adanya</span></summary>
        <ul>${W.map(w => `<li><b>Baris ${w.row}</b> · ${esc(w.judul)}<br><span class="small">${esc(w.text)}</span></li>`).join('')}</ul></details>` : '<p class="ok small">✓ Hitungan rincian anggaran cocok semua.</p>'}
      <p class="preview small">${plan ? `Akan dibuat <b>${plan.created}</b> kartu baru${plan.updated ? `, <b>${plan.updated}</b> diperbarui` : ''}${plan.same ? `, ${plan.same} sudah sama` : ''}.${plan.updated ? ' Kartu yang sudah ada hanya diperbarui isi RPK-nya; status, foto, dan catatan tidak berubah.' : ''}` : ''}
        ${plan && plan.unmapped.length ? `<br><span class="muted">Dilewati (tidak diimpor): ${plan.unmapped.map(esc).join('; ')}</span>` : ''}</p>`;
    goBtn.disabled = !plan || !plan.ops.length;
  }

  function sheetSel() {
    if (!st.wb || st.wb.sheets.length < 2) return '';
    return `<label>Lembar<select id="imp-sheet">${st.wb.sheets.map((sh, i) => `<option value="${i}" ${sh === st.sheet ? 'selected' : ''}>${esc(sh.name)}${findHeader(sh.rows) ? '' : ' (tanpa tabel)'}</option>`).join('')}</select></label>`;
  }

  function useSheet(sh) {
    st.sheet = sh; st.months = null; st.year = null; st.map = {}; st.src = {};
    st.res = sh ? parseRpkRows(sh.rows, fillMerges(sh), { sheetName: sh.name }) : { items: [], warnings: [] };
    draw();
  }

  dlg.querySelector('#imp-file').addEventListener('change', async e => {
    const f = e.target.files[0];
    if (!f) return;
    st.fileName = f.name;
    dlg.querySelector('#imp-fname').textContent = f.name;
    body.innerHTML = '<p class="muted small">Membaca file…</p>';
    try {
      if (!/\.xlsx$/i.test(f.name)) throw new Error('Format harus .xlsx. Untuk file .xls lama: buka di Excel → Simpan Sebagai → Buku Kerja Excel (.xlsx).');
      if (f.size > 15 * 1024 * 1024) throw new Error('File terlalu besar (maks 15 MB)');
      st.wb = await readXlsx(await f.arrayBuffer());
      useSheet(pickSheet(st.wb.sheets) || st.wb.sheets[0]);
    } catch (err) { st.res = null; body.innerHTML = `<p class="err">${esc(err.message)}</p>`; }
  });
  dlg.querySelector('#imp-tsv').addEventListener('input', e => {
    const rows = parseTSV(e.target.value || '');
    st.wb = null; st.fileName = 'Tempelan dari Excel';
    useSheet(rows.length ? { name: 'Tempelan', rows, merges: [] } : null);
  });
  body.addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'imp-sheet') { useSheet(st.wb.sheets[Number(t.value)]); return; }
    if (t.dataset.map !== undefined) st.map[t.dataset.map] = t.value;
    if (t.id === 'imp-year') st.year = Number(t.value) || st.year;
    if (t.dataset.month) st.months = [...body.querySelectorAll('[data-month]:checked')].map(x => Number(x.dataset.month));
    draw();
  });
}

/* ============================ Menu ⋮, PIN, bulan ============================ */

function menuSheet() {
  const me = state.me;
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const items = [
    ...(me.peran === 'admin' ? [{ label: 'Pengguna', icon: 'users', run: () => go('#/pengguna') }, { label: 'Impor RPK dari Excel', icon: 'upload', run: () => importDialog() }] : []),
    { label: `Sinkronkan sekarang${state.pending ? ` (${state.pending} menunggu)` : ''}`, icon: 'refresh', run: () => sync() },
    ...(!standalone ? [{ label: 'Pasang di HP', icon: 'phone', run: installApp }] : []),
    { label: 'Ganti PIN', icon: 'key', run: pinDialog },
    ...(state.backend.demo ? [{ label: 'Atur ulang data demo', icon: 'trash', run: () => { if (confirm('Atur ulang semua data demo?')) resetDemo(); } }] : []),
    { label: 'Keluar', icon: 'logout', color: '#dc2626', run: async () => {
      if (state.pending && !confirm(`Masih ada ${state.pending} perubahan yang belum terkirim dan akan hilang jika keluar sekarang. Tetap keluar?`)) return;
      await logout(); go('#/'); render(true);
    } },
  ];
  openSheet(`<div class="acct">${avatar(me.id, 'lg')}<div><b>${esc(me.nama)}</b><p class="muted small">${esc(me.jabatan || '')} · ${esc(ROLE_LABEL[me.peran])}<br>${esc(me.email || '')}</p></div></div>
    <p class="muted small sync-line">${state.pending ? `${state.pending} perubahan menunggu dikirim.` : 'Semua perubahan sudah terkirim.'}${state.lastSync ? ` Sinkron terakhir ${fmtTime(state.lastSync)}.` : ''}</p>`, items);
}

async function installApp() {
  if (installPrompt) { installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; return; }
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  openDialog(`<h3>${icon('phone')} Pasang di HP</h3><p>${ios ? 'Buka di <b>Safari</b> → tombol <b>Bagikan</b> → <b>Tambahkan ke Layar Utama</b>.' : 'Buka menu browser <b>⋮</b> → <b>Instal aplikasi</b> atau <b>Tambahkan ke layar utama</b>.'}</p>
    <div class="dlg-actions"><button type="button" class="btn primary" data-close>Mengerti</button></div>`);
}

function pinDialog() {
  openDialog(`
    <h3>${icon('key')} Ganti PIN</h3>
    <label>PIN lama<input name="lama" type="password" inputmode="numeric" maxlength="6" required></label>
    <label>PIN baru (6 angka)<input name="baru" type="password" inputmode="numeric" pattern="\\d{6}" maxlength="6" required></label>
    <label>Ulangi PIN baru<input name="ulang" type="password" inputmode="numeric" pattern="\\d{6}" maxlength="6" required></label>
    <div class="dlg-actions"><button type="button" class="btn" data-close>Batal</button><button class="btn primary" type="submit">Simpan</button></div>`,
  async form => {
    const fd = Object.fromEntries(new FormData(form));
    if (fd.baru !== fd.ulang) throw new Error('PIN baru tidak sama');
    await adminCall('changePin', { lama: fd.lama, baru: fd.baru });
    toast('PIN berhasil diganti', 'info');
  });
}

function periodPickDialog() {
  let year = Number((ui.periode || thisPeriod()).slice(0, 4));
  const draw = () => `<h3>Pilih bulan</h3>
    <div class="year-nav"><button type="button" class="ab-btn dark" data-y="-1" aria-label="Tahun sebelumnya">${icon('chevL')}</button><b>${year}</b><button type="button" class="ab-btn dark" data-y="1" aria-label="Tahun berikutnya">${icon('chevR')}</button></div>
    <div class="month-pick">${BLN.map((m, i) => { const p = `${year}-${String(i + 1).padStart(2, '0')}`; return `<button type="button" class="mp ${p === ui.periode ? 'on' : ''} ${p === thisPeriod() ? 'now' : ''}" data-p="${p}">${m}</button>`; }).join('')}</div>
    <div class="dlg-actions"><button type="button" class="btn" data-p="">Semua bulan</button><button type="button" class="btn primary" data-p="${thisPeriod()}">Bulan ini</button></div><p class="err dlg-err"></p>`;
  const dlg = openDialog(draw());
  dlg.addEventListener('click', e => {
    const y = e.target.closest('[data-y]');
    if (y) { year += Number(y.dataset.y); dlg.innerHTML = draw(); return; }
    const b = e.target.closest('[data-p]');
    if (b) { ui.periode = b.dataset.p; ui.calDay = null; closeDialog(); render(true); }
  });
}

/* ============================ Dialog & lembar bawah ============================ */

function openDialog(html, onSubmit, onCancel) {
  dialogRoot.innerHTML = `<div class="dlg-backdrop"><form class="dlg" novalidate><span class="grab"></span>${html}<p class="err dlg-err"></p></form></div>`;
  const back = dialogRoot.firstElementChild;
  const form = back.querySelector('form');
  const cancel = () => { closeDialog(); if (onCancel) onCancel(); };
  back.addEventListener('mousedown', e => { if (e.target === back) cancel(); });
  form.addEventListener('click', e => { if (e.target.closest('[data-close]')) cancel(); });
  form.addEventListener('keydown', e => { if (e.key === 'Escape') cancel(); });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (!form.checkValidity()) { form.reportValidity(); return; }
    if (!onSubmit) { closeDialog(); return; }
    const btn = form.querySelector('button[type=submit]');
    if (btn) btn.disabled = true;
    try {
      const r = await onSubmit(form);
      if (r !== false) closeDialog();
    } catch (err) {
      const el = form.querySelector('.dlg-err');
      if (el) el.textContent = err.message;
    } finally { if (btn) btn.disabled = false; }
  });
  const first = form.querySelector('input:not([type=hidden]):not([type=checkbox]):not([type=radio]), textarea');
  if (first && finePointer()) first.focus();
  return form;
}
function closeDialog() { dialogRoot.innerHTML = ''; }

function openSheet(headHtml, items) {
  const dlg = openDialog(`${headHtml}<div class="sheet-items">${items.map((it, i) => `<button type="button" class="sheet-item" data-i="${i}" ${it.color ? `style="--ic:${it.color}"` : ''}>${icon(it.icon)}<span>${esc(it.label)}</span></button>`).join('')}</div>
    <div class="dlg-actions"><button type="button" class="btn" data-close>Tutup</button></div>`);
  dlg.classList.add('sheet');
  dlg.addEventListener('click', e => {
    const b = e.target.closest('[data-i]');
    if (!b) return;
    closeDialog();
    items[Number(b.dataset.i)].run();
  });
}

/* ============================ Event global ============================ */

document.addEventListener('click', e => {
  const cardEl = e.target.closest('.kcard');
  if (cardEl && !e.target.closest('a,button')) {
    if (justDragged) return;
    go(`#/k/${cardEl.dataset.id}`);
    return;
  }
  const a = e.target.closest('[data-act]');
  if (!a || dialogRoot.contains(a)) return;
  const act = a.dataset.act;
  const r = parseRoute();
  const c = r.view === 'k' ? cardById(r.id) : null;
  switch (act) {
    case 'back': goBack(); break;
    case 'sync': sync(); toast(state.online ? (state.pending ? `Mengirim ${state.pending} perubahan…` : 'Memeriksa data terbaru…') : 'Sedang offline. Perubahan dikirim otomatis saat ada sinyal.'); break;
    case 'menu': menuSheet(); break;
    case 'period': ui.periode = shiftPeriod(ui.periode, Number(a.dataset.n)); ui.calDay = null; render(true); break;
    case 'period-pick': periodPickDialog(); break;
    case 'filter': ui.filter = a.dataset.f; render(true); break;
    case 'goto-filter': ui.filter = a.dataset.f; go('#/'); break;
    case 'tab': ui.boardTab[r.id] = a.dataset.status; render(true); break;
    case 'new-card': newCardDialog(a.dataset.board, a.dataset.board ? (ui.boardTab[a.dataset.board] || 'belum') : 'belum'); break;
    case 'compose': openComposer(a); break;
    case 'cal-day': ui.calDay = ui.calDay === Number(a.dataset.day) ? null : Number(a.dataset.day); render(true); break;
    case 'card-status': if (c) changeStatus(c, a.dataset.status); break;
    case 'prog': if (c) {
      const n = Math.max(0, Math.min(100, Number(c.progres || 0) + Number(a.dataset.d)));
      if (n === 100) changeStatus(c, 'selesai'); else dispatch('card.save', { id: c.id, progres: n });
    } break;
    case 'edit-tidak': if (c) tidakDialog(c, vals => dispatch('card.save', { id: c.id, ...vals })); break;
    case 'card-member': if (c) {
      const ids = anggotaIds(c); const id = a.dataset.uid;
      dispatch('card.save', { id: c.id, anggota: (ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id]).join(',') });
    } break;
    case 'card-copy': if (c) copyDialog(c); break;
    case 'card-archive': if (c && confirm('Arsipkan kegiatan ini? Kegiatan disembunyikan (data tetap ada di Google Sheet).')) {
      dispatch('card.save', { id: c.id, arsip: 'ya' }); go('#/'); } break;
    case 'bukti-view': viewBukti(a.dataset.bid); break;
    case 'bukti-del': { const bk = D().bukti.find(x => x.id === a.dataset.bid); const what = bk && isDocName(bk.nama) ? `dokumen "${bk.nama}"` : 'foto ini';
      if (confirm(`Hapus ${what} dari kegiatan? (Berkas asli tetap tersimpan di Google Drive.)`)) dispatch('bukti.del', { id: a.dataset.bid }); break; }
    case 'board-new': boardDialog(null); break;
    case 'board-settings': boardDialog(boardById(a.dataset.id)); break;
    case 'user-new': userDialog(null); break;
    case 'user-edit': userDialog(userById(a.dataset.uid)); break;
    case 'print': window.print(); break;
    case 'csv': downloadCsv(); break;
    case 'reset-demo': if (confirm('Atur ulang semua data demo ke kondisi awal?')) resetDemo(); break;
    default: break;
  }
});

document.addEventListener('change', e => {
  const a = e.target.closest('[data-act]');
  if (!a) return;
  if (a.dataset.act === 'klaster-sel') { ui.klaster = a.value; render(true); }
  if (a.dataset.act === 'cal-board-sel') { ui.calBoard = a.value; render(true); }
});
document.addEventListener('input', e => {
  if (e.target.id === 'q') { ui.search = e.target.value; render(true); }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.matches('.kcard')) e.target.click();
});

window.addEventListener('hashchange', () => { navDepth++; render(); });
window.addEventListener('rpk-error', e => toast(e.detail, 'error'));
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; });
let wasWide = wide();
window.addEventListener('resize', () => { if (wide() !== wasWide) { wasWide = wide(); render(true); } });

subscribe(() => render());
init().then(() => render(true)).catch(err => {
  app.innerHTML = `<div class="empty">Gagal memulai aplikasi: ${esc(err.message)}</div>`;
  console.error(err);
});
