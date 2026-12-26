// Antarmuka Monitoring Kinerja Digital Puskesmas (PKP) — dirancang untuk HP, tetap bisa dipakai di laptop.
import { state, subscribe, init, login, logout, dispatch, sync, adminCall, getFile, resetDemo, FITUR } from './store.js';
import {
  ROLE_LABEL, BOARD_COLORS, uid, todayStr, boardRole, canManageBoard, klasterPapan, papanKlaster, peranKlaster, klasterDariId,
  fmtDate, fmtTime, BULAN_NAMA, initials, avatarColor, esc, isDocName, fmtSize,
} from './core.js';
import {
  INDIKATOR, KELOMPOK, REKAP, PERIODE, NILAI_K1, VERIF_KOLOM, CONTOH_VERIF, idIndikator, indikatorDari, hitungTahun, hitungIndikator,
  targetTetap, targetDari, bacaAngka, fmtAngka, fmtPersen, fmtNilai,
} from './hitung.js';

const app = document.getElementById('app');
const dialogRoot = document.getElementById('dialog-root');
const CFG = window.RPK_CONFIG || {};
const APP_NAME = CFG.NAMA_APLIKASI || 'Monitoring Kinerja Digital Puskesmas';
const APP_SUB = CFG.SUBJUDUL || 'Penilaian Kinerja Puskesmas (PKP)';
const MAX_USERS = CFG.MAX_USERS || 50;
const TAHUN_AWAL = 2026; // tahun pertama yang dipantau

const kini = new Date();
const ui = { tahun: Math.max(TAHUN_AWAL, kini.getFullYear()), bulan: kini.getMonth() + 1, periode: `t${Math.ceil((kini.getMonth() + 1) / 3)}`, search: '', filter: 'semua' };
let installPrompt = null;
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

const KOSONG = { users: [], boards: [], members: [], indikator: [], verifikasi: [], profil: [], notes: [], bukti: [] };
const D = () => state.data || KOSONG;
const userById = id => D().users.find(u => u.id === id);
const boardById = id => D().boards.find(b => b.id === id);
const buktiOf = id => D().bukti.filter(b => b.kartu_id === id);
const notesOf = id => D().notes.filter(n => n.kartu_id === id);
const membersOf = bid => D().members.filter(m => m.board_id === bid);
const firstName = u => (u ? u.nama.replace(/^(dr|drg|ns|bd|apt)\.?\s+/i, '').split(' ')[0] : '?');
const hhmm = iso => { const d = new Date(iso); return `${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`; };
const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

const serverSiap = () => D().fitur === FITUR;
const peranK = k => peranKlaster(state.me, k, D().boards, D().members);
const bolehIsi = k => serverSiap() && ['admin', 'anggota'].includes(peranK(k));
const adminK = k => serverSiap() && peranK(k) === 'admin';
const klasterSaya = () => [1, 2, 3, 4, 5].filter(k => peranK(k));
const papanK = k => papanKlaster(k, D().boards) || { id: '', nama: `Klaster ${k}`, warna: BOARD_COLORS[k - 1] };
const profil = () => ({ puskesmas: 'Abung Kunang', kecamatan: '', kabupaten: '', tipe: '1', ...(D().profil.find(p => p.id === `f_${ui.tahun}`) || {}) });

// Hitungan satu tahun; dibuat ulang hanya bila data atau tahun berubah.
let memo = null;
function H() {
  if (!memo || memo.tahun !== ui.tahun) {
    const rows = new Map(D().indikator.map(r => [r.id, r]));
    memo = { tahun: ui.tahun, rows, ...hitungTahun(ui.tahun, rows, profil().tipe) };
  }
  return memo;
}
const barisOf = id => H().rows.get(id) || {};
// Indikator Rawat Inap tidak perlu diisi puskesmas non rawat inap (catatan di file Excel).
const RAWAT_INAP = new Set(['1_143', '1_144', '1_145', '5_231']);
const perluDiisi = it => profil().tipe !== '2' || !RAWAT_INAP.has(`${it.klaster}_${it.r}`);
const indikatorK = k => INDIKATOR.filter(it => it.klaster === k && perluDiisi(it));
const nilaiKelompok = g => (g.s === 1 ? H().k1[g.r][12] : H().k2[g.r][6]);
const adaBulan = (id, b = ui.bulan) => !['', undefined].includes(barisOf(id)[`b${b}`]);

function avatar(userId, size = '') {
  const u = userById(userId);
  const name = u ? u.nama : '?';
  return `<span class="av ${size}" style="background:${avatarColor(userId)}" title="${esc(name)}">${esc(initials(name))}</span>`;
}
const boardAv = (k, size = '') => `<span class="bd-av ${size}" style="--bc:${esc(papanK(k).warna || '#00753B')}">${k}</span>`;

function toast(msg, type = '') {
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.textContent = msg;
  document.getElementById('toasts').appendChild(t);
  setTimeout(() => t.classList.add('out'), 3500);
  setTimeout(() => t.remove(), 4000);
}

/* ============================ Rute ============================ */

function parseRoute() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  return { view: parts[0] || 'beranda', id: parts[1] || null, sub: parts[2] || null };
}
const go = hash => { location.hash = hash; };
function parentOf(r) {
  if (r.view === 'i' && r.sub) return `#/i/${r.id}`;
  if (r.view === 'i') return `#/klaster/${klasterDariId(r.id) || 1}`;
  return '#/';
}
function goBack() {
  if (navDepth > 0) history.back();
  else go(parentOf(parseRoute()));
}

/* ============================ Kerangka layar ============================ */

const VIEWS = {};

const teksBilah = () => (state.syncing ? 'Memuat data PKP…' : !state.online ? 'Perlu internet sekali untuk memuat data PKP.' : 'Server belum diperbarui ke versi PKP. Pengisian dikunci sampai admin memasang Code.gs terbaru.');

function render(force) {
  if (!state.me || !state.data || state.needLogin) { lastKey = null; renderLogin(); return; }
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

  app.innerHTML = `
    ${state.backend.demo ? `<div class="demo-bar">Mode demo · data hanya di perangkat ini · <button class="link" data-act="reset-demo">atur ulang</button></div>` : ''}
    ${serverSiap() ? '' : `<div class="demo-bar" id="bilah">${teksBilah()}</div>`}
    <header class="appbar">${V.bar(r)}</header>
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
  const chip = app.querySelector('.chips .chip.on');
  if (chip && !sameRoute) chip.parentElement.scrollLeft = chip.offsetLeft - chip.parentElement.offsetLeft - 60;
  if (V.mount) V.mount(r, sameRoute);
  loadThumbs(app);
}

// Perbarui hanya bagian [data-p] yang berubah, supaya kolom yang sedang diketik dan posisi gulir tidak terganggu saat data disinkronkan.
function tambal(V, r) {
  const bilah = document.getElementById('bilah');
  if (!!bilah === serverSiap()) { render(true); return; }
  if (bilah) bilah.textContent = teksBilah();
  app.querySelector('.appbar').innerHTML = V.bar(r);
  const t = document.createElement('template');
  t.innerHTML = V.body(r);
  const lama = new Map([...app.querySelectorAll('[data-p]')].map(el => [el.dataset.p, el]));
  const act = document.activeElement;
  t.content.querySelectorAll('[data-p]').forEach(n => {
    const o = lama.get(n.dataset.p);
    if (!o || o.outerHTML === n.outerHTML) return;
    const berisi = o.contains(act);
    if (berisi && act.matches('input, textarea, select')) return;
    const id = berisi && act.id;
    o.replaceWith(n);
    if (id) { const el = document.getElementById(id); if (el) el.focus(); }
  });
  loadThumbs(app);
}

function bottomNav(r) {
  const items = [['beranda', '#/', 'board', 'Klaster'], ['rekap', '#/rekap', 'chart', 'Rekapitulasi'], ['verifikasi', '#/verifikasi', 'check', 'Verifikasi'], ['petunjuk', '#/petunjuk', 'info', 'Petunjuk']];
  return `<nav class="bottomnav">${items.map(([k, h, ic, l]) => `<a href="${h}" class="${r.view === k ? 'on' : ''}"><span class="bn-ic">${icon(ic)}</span><span>${l}</span></a>`).join('')}</nav>`;
}

function syncBtn() {
  let cls = 'ok', ic = 'cloud';
  if (state.syncing) { cls = 'busy'; ic = 'refresh'; } else if (!state.online) { cls = 'off'; ic = 'cloudoff'; }
  const badge = state.pending ? `<span class="ab-badge">${state.pending}</span>` : '';
  const label = state.syncing ? 'Menyinkron' : !state.online ? `Offline${state.pending ? `, ${state.pending} menunggu` : ''}` : state.pending ? `${state.pending} menunggu dikirim` : 'Tersinkron';
  return `<button class="ab-btn sync ${cls}" data-act="sync" title="${esc(label)}" aria-label="${esc(label)}">${icon(ic)}${badge}</button>`;
}
const periodChip = () => `<button class="period-chip" data-act="period-pick" aria-label="Pilih bulan pengisian">${BLN[ui.bulan - 1]} ${ui.tahun}${icon('chevD')}</button>`;
const tahunChip = () => `<button class="period-chip" data-act="period-pick" aria-label="Pilih tahun">${ui.tahun}${icon('chevD')}</button>`;
const menuBtn = () => `<button class="ab-btn" data-act="menu" aria-label="Menu">${icon('dots', 'dots')}</button>`;
const backBtn = () => `<button class="ab-btn" data-act="back" aria-label="Kembali">${icon('back')}</button>`;
const barTitle = (title, sub) => `<div class="ab-title"><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div>`;
const periodeChips = () => `<div class="chips" data-keep="chips">${PERIODE.map(p => `<button class="chip ${ui.periode === p.key ? 'on' : ''}" data-act="periode" data-k="${p.key}">${p.label}</button>`).join('')}</div>`;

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
      app.innerHTML = '';
      render(true);
    } catch (err) {
      document.getElementById('lg-err').textContent = err.message;
      btn.disabled = false; btn.textContent = 'Masuk';
    }
  });
}


/* ============================ Beranda: lima klaster ============================ */

// Laporan PKP dikirim ke Dinkes paling lambat tanggal 5 bulan pertama tribulan berikutnya (tab CARA PENGISIAN).
function tenggatLaporan() {
  const now = new Date();
  const q = Math.floor(now.getMonth() / 3);
  const awal = now.getDate() <= 5 && now.getMonth() % 3 === 0; // tanggal 1-5: yang ditunggu masih laporan tribulan lalu
  const akhir = new Date(now.getFullYear(), (awal ? q : q + 1) * 3, 5);
  const trib = ['IV', 'I', 'II', 'III'][akhir.getMonth() / 3];
  return { trib, tgl: `${akhir.getDate()} ${BULAN_NAMA[akhir.getMonth()]} ${akhir.getFullYear()}` };
}

function isianKlaster(k) {
  const list = indikatorK(k);
  const terisi = list.filter(it => adaBulan(idIndikator(ui.tahun, it))).length;
  const tanpaSasaran = k === 1 ? 0 : list.filter(it => !barisOf(idIndikator(ui.tahun, it)).sasaran).length;
  return { total: list.length, terisi, tanpaSasaran };
}
const kelompokKlaster = k => KELOMPOK.find(g => g.klaster === k && !g.kode && /^KLASTER/.test(g.nama));
// Klaster 1 punya dua bagian di Excel (Manajemen dan Lintas Klaster); nilainya = Cakupan Manajemen.
const nilaiKlaster = (k, i = 6) => (k === 1 ? H().manajemen[i] : H().k2[kelompokKlaster(k).r][i]);
const lengkap = () => klasterSaya().length === 5;

VIEWS.beranda = {
  bar: () => `<div class="ab-brand"><img src="icons/icon-192.png" alt=""><h1 class="brand">${esc(APP_NAME)}</h1></div>
    <div class="ab-actions">${periodChip()}${syncBtn()}${menuBtn()}</div>`,
  body: () => {
    const ks = klasterSaya();
    const t = tenggatLaporan();
    if (!ks.length) return `<div class="empty">${icon('board', 'big')}<p>Anda belum menjadi anggota klaster mana pun. Hubungi admin.</p></div>`;
    return `<div class="wrap">
      ${lengkap() ? `<a class="card duo" href="#/rekap" data-p="duo">
        <span><small>Cakupan Manajemen</small><b>${fmtNilai(1, H().manajemen[6])}</b><small class="muted">dari 10 · target &gt; 8,4</small></span>
        <span><small>Cakupan Pelayanan</small><b>${fmtNilai(2, H().pelayanan[6])}</b><small class="muted">target &gt; 90%</small></span></a>` : ''}
      <div class="info-bar">${icon('clock')}<span>Laporan PKP Tribulan ${t.trib} ke Dinas Kesehatan paling lambat <b>${t.tgl}</b>.</span></div>
      <h2 class="sec">Pengisian ${BULAN_NAMA[ui.bulan - 1]} ${ui.tahun}</h2>
      <div class="list">${ks.map(k => {
        const s = isianKlaster(k), b = papanK(k);
        return `<a class="li" href="#/klaster/${k}" data-p="k${k}">${boardAv(k)}<span class="li-body">
          <span class="li-row"><b class="li-title">${esc(b.nama)}</b><span class="li-time strong" title="Nilai tahunan">${fmtNilai(k === 1 ? 1 : 2, nilaiKlaster(k))}</span></span>
          <span class="li-row"><span class="li-sub">${s.terisi} dari ${s.total} indikator terisi${s.tanpaSasaran ? ` · <span class="late">${s.tanpaSasaran} tanpa sasaran</span>` : ''}</span></span>
          <span class="bar"><span style="width:${s.total ? s.terisi / s.total * 100 : 0}%"></span></span></span></a>`;
      }).join('')}</div>
      <p class="hint">Angka di kanan = nilai tahunan sementara. Ketuk klaster untuk mengisi.</p></div>`;
  },
  update: r => tambal(VIEWS.beranda, r),
};

/* ============================ Klaster: daftar indikator + isian cepat ============================ */

const adaTidak = it => it.s === 2 && it.r === 234; // satu-satunya indikator "Ada / Tidak"
const judulIsian = it => `${it.nama} bulan ${BULAN_NAMA[ui.bulan - 1]}`;

function skorBtn(id, it, ro) {
  const v = barisOf(id)[`b${ui.bulan}`];
  return `<span class="skor" role="group" aria-label="Nilai ${esc(judulIsian(it))}">${NILAI_K1.map(n => `<button id="s-${id}-${n}" class="sk n${n} ${v === String(n) ? 'on' : ''}" data-act="skor" data-id="${id}" data-v="${n}" aria-pressed="${v === String(n)}" title="${esc(it.skala[NILAI_K1.indexOf(n)])}" ${ro ? 'disabled' : ''}>${n}</button>`).join('')}</span>`;
}
const isianAngka = (id, k, v, label, ro, cls = '') => `<input class="angka ${cls}" id="f-${id}-${k}" data-isi="${k}" data-id="${id}" inputmode="decimal" autocomplete="off" value="${esc(fmtAngka(v, 6))}" aria-label="${esc(label)}" ${ro ? 'readonly' : ''}>`;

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

/* ============================ Satu indikator ============================ */

const teks = s => esc(s).replace(/\n/g, '<br>');

function isiK1(id, it, ro) {
  const row = barisOf(id), v = row[`b${ui.bulan}`];
  return `<section class="card" data-p="isi"><h3>Nilai ${BULAN_NAMA[ui.bulan - 1]} ${ui.tahun}</h3>
    <div class="bln-row">${BLN.map((b, i) => `<button class="bln ${ui.bulan === i + 1 ? 'on' : ''}" id="bln-${i + 1}" data-act="bulan" data-b="${i + 1}"><small>${b}</small><b>${esc(row[`b${i + 1}`] ?? '') || '–'}</b></button>`).join('')}</div>
    <div class="skala">${NILAI_K1.map((n, i) => `<button class="skl n${n} ${v === String(n) ? 'on' : ''}" id="skl-${n}" data-act="skor" data-id="${id}" data-v="${n}" aria-pressed="${v === String(n)}" ${ro ? 'disabled' : ''}><b>${n}</b><span>${teks(it.skala[i])}</span></button>`).join('')}</div>
    ${ro ? '' : '<p class="muted small">Ketuk nilai yang sama sekali lagi untuk mengosongkan.</p>'}
    <p class="small">Nilai tahunan: <b>${fmtAngka(H().ind.get(id).total)}</b> <span class="muted">(nilai terakhir yang lebih dari 0)</span></p></section>`;
}

function isiK2(id, it, ro) {
  const row = barisOf(id), h = H().ind.get(id), adm = adminK(it.klaster);
  const tetap = targetTetap(it);
  const tFile = it.targetTeks || (it.target !== undefined ? fmtPersen(it.target, 2) : '');
  const jTeks = typeof it.j === 'number' ? fmtPersen(it.j, 2) : it.j === 'sumI80' ? '80%' : '';
  const T = targetDari(it, row);
  return `<section class="card" data-p="sas"><h3>Sasaran dan target ${ui.tahun}</h3>
      <div class="two"><label>Total sasaran${it.satuan ? ` (${esc(it.satuan)})` : ''}${isianAngka(id, 'sasaran', row.sasaran, 'Total sasaran', !adm)}</label>
      <label>Target${tetap ? `<input readonly value="${esc(tFile)}">` : `<span class="akhiran">${isianAngka(id, 'target', T === null ? '' : +(T * 100).toFixed(6), 'Target persen', !adm)}<i>%</i></span>`}</label></div>
      <p class="small">Target sasaran: <b>${fmtAngka(h.J)}</b>${tetap && jTeks && jTeks !== tFile ? ` <span class="muted">(rumus Excel memakai ${jTeks})</span>` : ''}${row.target && !tetap && Number(row.target) !== it.target ? ` <span class="muted">(target file: ${tFile})</span>` : ''}</p>
      ${adm ? '' : '<p class="muted small">Sasaran dan target diisi admin klaster.</p>'}</section>
    <section class="card"><h3>Pencapaian per bulan ${ui.tahun}</h3>
      ${adaTidak(it) ? '<p class="small">Isi <b>1</b> bila ada, <b>0</b> bila tidak. Total sasaran juga diisi 1.</p>' : ''}
      <div class="bln-grid">${BLN.map((b, i) => `<label data-p="b${i + 1}" class="${ui.bulan === i + 1 ? 'kini' : ''}">${b}${isianAngka(id, `b${i + 1}`, row[`b${i + 1}`], `Pencapaian ${BULAN_NAMA[i]}`, ro)}</label>`).join('')}</div>
      <p class="small" data-p="tot">Total: <b>${fmtAngka(h.total)}</b>${it.w === 'last' ? ' <span class="muted">(isian terakhir)</span>' : it.w === 'avg' ? ' <span class="muted">(rata-rata bulan terisi)</span>' : ''}</p></section>
    <section class="card" data-p="cak"><h3>Cakupan</h3><div class="cak">${PERIODE.map((p, i) => `<div class="${p.key === 'th' ? 'th' : ''}"><small>${p.short}</small><b>${fmtPersen(h.c[i])}</b><span class="bar"><span style="width:${h.c[i] * 100}%"></span></span></div>`).join('')}</div></section>`;
}

function badanIndikator(id, it) {
  const row = barisOf(id), ro = !bolehIsi(it.klaster), adm = adminK(it.klaster);
  const all = buktiOf(id), docs = all.filter(b => isDocName(b.nama)), foto = all.filter(b => !isDocName(b.nama));
  const nk = notesOf(id).filter(n => n.tipe === 'komentar').length;
  const induk = KELOMPOK.filter(g => g.s === it.s && g.avg.includes(it.r))[0];
  const ub = userById(row.diubah_oleh);
  return `<div class="wrap info">
    <section class="card"><p class="muted small">${esc(induk.kode)} ${esc(induk.nama)}</p><h2 class="judul">${it.no ? `${esc(it.no)}. ` : ''}${esc(it.nama)}</h2>
      ${it.keg && it.keg !== it.nama ? `<p class="small">${esc(it.keg)}</p>` : ''}
      <details ${wide() ? 'open' : ''}><summary><span class="link-like">Definisi${it.cara ? ' dan cara hitung' : ''}</span></summary>
        <p class="small">${teks(it.def)}</p>${it.cara ? `<h4>Cara penghitungan</h4><p class="small">${teks(it.cara)}</p>` : ''}
        ${it.sumber ? `<h4>Sumber data</h4><p class="small">${teks(it.sumber)}</p>` : ''}${it.ket ? `<h4>Keterangan file</h4><p class="small">${teks(it.ket)}</p>` : ''}</details></section>
    ${it.s === 1 ? isiK1(id, it, ro) : isiK2(id, it, ro)}
    <section class="card" data-p="ket"><label>Keterangan<textarea id="f-${id}-keterangan" data-isi="keterangan" data-id="${id}" rows="2" maxlength="1000" ${ro ? 'readonly' : ''}>${esc(row.keterangan)}</textarea></label></section>
    <section class="card actions"><a class="row-btn" href="#/i/${id}/catatan">${icon('msg')}<span data-p="nk">Catatan dan foto bukti<small>${nk} catatan · ${foto.length} foto</small></span>${icon('chevR', 'muted')}</a></section>
    <section class="card"><h3>Dokumen bukti</h3>
      <div class="doc-list" data-p="docs">${docs.map(b => { const u = userById(b.user_id); return `<div class="doc-row">
        <button class="doc-open" data-act="bukti-view" data-bid="${b.id}" aria-label="Buka ${esc(b.nama)}">${docTile(b, false)}<span class="doc-meta"><b>${esc(b.nama)}</b>
        <span class="muted small">${b.ukuran ? `${fmtSize(b.ukuran)} · ` : ''}${esc(u ? u.nama : '')} · ${b._pending ? 'menunggu sinyal' : fmtTime(b.waktu)}</span></span></button>
        ${adm ? `<button class="mg-del" data-act="bukti-del" data-bid="${b.id}" aria-label="Hapus ${esc(b.nama)}">${icon('trash')}</button>` : ''}</div>`; }).join('') || '<p class="muted small">Belum ada dokumen.</p>'}</div>
      ${adm ? `<label class="btn block primary doc-up">${icon('upload')}<span>Unggah dokumen</span><input type="file" id="info-doc" accept="${DOC_ACCEPT}" multiple hidden></label>` : ''}
      <p class="muted small">${adm ? 'PDF, Word (.docx), Excel (.xlsx) · maks 10 MB per berkas.' : 'Dokumen diunggah oleh admin klaster.'}</p></section>
    ${foto.length ? `<section class="card"><h3>Foto bukti</h3><div class="media-grid" data-p="foto">${foto.map(b => `<div class="mg"><button class="mg-img" data-act="bukti-view" data-bid="${b.id}" aria-label="Lihat foto"><img data-thumb="${b.id}" alt=""></button>
      ${ro ? '' : `<button class="mg-del" data-act="bukti-del" data-bid="${b.id}" aria-label="Hapus foto">${icon('trash')}</button>`}</div>`).join('')}</div></section>` : ''}
    <p class="muted small center" data-p="meta">${row.diubah ? `Diubah ${ub ? `oleh ${esc(ub.nama)} ` : ''}${fmtTime(row.diubah)}` : 'Belum pernah diisi'} · Excel: ${it.s === 1 ? 'KLASTER 1' : 'KLASTER 2,3,4,5'} baris ${it.r}</p></div>`;
}

/* ---------- Catatan & foto (gaya chat) ---------- */

function dateKey(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function dayLabel(iso) {
  const key = dateKey(new Date(iso));
  const y = new Date(); y.setDate(y.getDate() - 1);
  return key === todayStr() ? 'Hari ini' : key === dateKey(y) ? 'Kemarin' : fmtDate(key, true);
}

function timelineItems(id) {
  return [
    ...notesOf(id).map(n => ({ t: n.waktu, kind: n.tipe, n })),
    ...buktiOf(id).map(b => ({ t: b.waktu, kind: 'bukti', b })),
  ].sort((a, z) => (a.t || '').localeCompare(z.t || ''));
}

function timeline(id) {
  const me = state.me;
  const items = timelineItems(id);
  let html = '';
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
  if (!items.length) html += '<div class="sys"><span>Belum ada catatan. Tulis catatan atau kirim foto bukti di bawah.</span></div>';
  return html;
}

const chatSig = id => timelineItems(id).map(i => (i.n || i.b).id + (i.b && i.b._pending ? 'p' : '')).join(',');
const cariInd = r => { const x = indikatorDari(r.id); return x && peranK(x.it.klaster) ? x.it : null; };

VIEWS.i = {
  bar: r => {
    const it = cariInd(r);
    if (!it) return `${backBtn()}${barTitle('Indikator')}`;
    return `${backBtn()}${boardAv(it.klaster, 'sm')}${r.sub ? `<div class="ab-title"><h1 class="clamp2">${esc(it.nama)}</h1></div>` : barTitle(`Klaster ${it.klaster}`, 'Indikator')}
      <div class="ab-actions">${r.sub ? '' : it.s === 1 ? periodChip() : tahunChip()}${syncBtn()}</div>`;
  },
  mainClass: r => (r.sub ? 'chat-main' : 'info-main'),
  body: r => {
    const it = cariInd(r);
    if (!it) return `<div class="empty">${icon('archive', 'big')}<p>Indikator tidak ditemukan atau bukan klaster Anda.</p><a class="btn" href="#/">Kembali</a></div>`;
    return r.sub ? `<div class="chat" id="chat">${timeline(r.id)}</div>` : badanIndikator(r.id, it);
  },
  footer: r => {
    const it = cariInd(r);
    if (!it || !r.sub || !serverSiap()) return '';
    const ed = bolehIsi(it.klaster), adm = adminK(it.klaster);
    return `<form class="composer ${ed ? 'can-photo' : ''}" id="composer">
      <div class="cbox">
        ${ed ? `<button type="button" class="cbtn" id="b-attach" aria-label="${adm ? 'Lampirkan foto atau dokumen' : 'Lampirkan foto dari galeri'}">${icon('clip')}</button><input type="file" id="f-attach" accept="image/*" multiple hidden>${adm ? `<input type="file" id="f-doc" accept="${DOC_ACCEPT}" multiple hidden>` : ''}` : ''}
        <textarea id="msg" rows="1" placeholder="Tulis catatan…"></textarea>
        ${ed ? `<label class="cbtn cam" aria-label="Ambil foto">${icon('camera')}<input type="file" id="f-cam" accept="image/*" capture="environment" hidden></label>` : ''}
      </div>
      <button class="send" type="submit" aria-label="Kirim">${icon('send')}</button>
    </form>`;
  },
  mount: (r, sameRoute) => {
    const it = cariInd(r);
    if (!it) return;
    if (!r.sub) {
      const idoc = document.getElementById('info-doc');
      if (idoc) idoc.addEventListener('change', () => { const fs = [...idoc.files]; idoc.value = ''; if (fs.length) uploadFiles(r.id, fs, 'Dokumen bukti'); });
      return;
    }
    VIEWS.i.sig = chatSig(r.id);
    const main = app.querySelector('.main');
    if (!sameRoute) requestAnimationFrame(() => { main.scrollTop = main.scrollHeight; });
    const form = document.getElementById('composer');
    if (!form) return;
    const ta = document.getElementById('msg');
    const grow = () => { ta.style.height = 'auto'; ta.style.height = `${Math.min(ta.scrollHeight, 120)}px`; form.classList.toggle('has-text', !!ta.value.trim()); };
    ta.addEventListener('input', grow);
    ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && finePointer()) { e.preventDefault(); form.requestSubmit(); } });
    form.addEventListener('submit', e => {
      e.preventDefault();
      const isi = ta.value.trim();
      if (!isi) return;
      dispatch('note.add', { id: uid('n'), kartu_id: r.id, isi });
      ta.value = ''; grow();
    });
    const battach = document.getElementById('b-attach');
    if (battach) battach.addEventListener('click', () => {
      const fdoc = document.getElementById('f-doc');
      if (!fdoc) { document.getElementById('f-attach').click(); return; }
      openSheet('<h3>Lampirkan</h3>', [
        { label: 'Foto dari galeri', icon: 'camera', run: () => document.getElementById('f-attach').click() },
        { label: 'Dokumen (PDF, Word, Excel · maks 10 MB)', icon: 'file', color: '#2563eb', run: () => fdoc.click() },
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
        uploadFiles(r.id, files, cap);
      });
    }
  },
  update: r => {
    const it = cariInd(r);
    if (!it || (r.sub && !!document.getElementById('composer') !== serverSiap())) { render(true); return; }
    if (!r.sub) { // foto pertama menambah satu bagian baru: gambar ulang penuh
      if (!!app.querySelector('[data-p="foto"]') !== buktiOf(r.id).some(b => !isDocName(b.nama))) render(true); else tambal(VIEWS.i, r);
      return;
    }
    app.querySelector('.appbar').innerHTML = VIEWS.i.bar(r);
    const sig = chatSig(r.id);
    if (sig === VIEWS.i.sig) return;
    VIEWS.i.sig = sig;
    const main = app.querySelector('.main');
    const atBottom = main.scrollHeight - main.scrollTop - main.clientHeight < 150;
    document.getElementById('chat').innerHTML = timeline(r.id);
    loadThumbs(app);
    if (atBottom) requestAnimationFrame(() => { main.scrollTop = main.scrollHeight; });
  },
};

/* ---------- Simpan isian ---------- */

function simpanIsian(id, k, mentah) {
  const x = indikatorDari(id);
  if (!x) return false;
  const row = barisOf(id), it = x.it;
  let v = mentah;
  if (k !== 'keterangan') {
    v = bacaAngka(mentah);
    if (v === null) { toast('Isi dengan angka, misalnya 1200 atau 2,6', 'error'); return false; }
    if (it.s === 2 && it.r === 234 && k !== 'target' && !['', '0', '1'].includes(v)) { toast('Isi 1 (ada) atau 0 (tidak)', 'error'); return false; }
    if (/^b/.test(k) && it.s === 2 && Number(v) > 999999999) { toast('Angka terlalu besar', 'error'); return false; }
    if (k === 'target' && v !== '') {
      if (Number(v) <= 0 || Number(v) > 100) { toast('Target diisi antara 0 dan 100 persen', 'error'); return false; }
      v = String(+(Number(v) / 100).toFixed(6));
      if (Number(v) === it.target) v = ''; // sama dengan file: kembali memakai target file
    }
  } else v = String(mentah).trim();
  const lama = String(row[k] ?? '');
  if (lama === v) return true;
  const nama = k === 'keterangan' ? 'keterangan' : k === 'sasaran' ? 'total sasaran' : k === 'target' ? 'target' : BULAN_NAMA[Number(k.slice(1)) - 1];
  const tampil = z => (k === 'target' ? fmtPersen(z === '' ? it.target : z, 2) : z === '' ? 'kosong' : fmtAngka(z, 6));
  dispatch('ind.save', { id, f: { [k]: v },
    _log: { id: uid('n'), isi: k === 'keterangan' ? 'mengubah keterangan' : `mengisi ${nama} ${x.tahun}: ${tampil(lama)} → ${tampil(v)}` } });
  if (/^b/.test(k) && v !== '' && it.s === 2 && !row.sasaran) toast(`Tersimpan. Cakupan masih 0% karena total sasaran belum diisi${adminK(it.klaster) ? '' : ' oleh admin klaster'}.`, 'info');
  return true;
}

/* ============================ Rekapitulasi ============================ */

const ambang = (s, v) => (s === 1 ? (v > 8.4 ? 'baik' : v >= 5.5 ? 'cukup' : 'kurang') : (v > 0.9 ? 'baik' : v >= 0.81 ? 'cukup' : 'kurang'));
const rekapSaya = () => REKAP.map((x, i) => ({ ...x, i, k: Number(x.kode[0]) })).filter(x => peranK(x.k));
const kopCetak = judul => { const p = profil(); return `<div class="print-only print-head"><h1>${esc(judul)}</h1><p>Puskesmas ${esc(p.puskesmas)}${p.kecamatan ? ` · Kecamatan ${esc(p.kecamatan)}` : ''}${p.kabupaten ? ` · Kabupaten ${esc(p.kabupaten)}` : ''} · ${p.tipe === '2' ? 'Non Rawat Inap' : 'Rawat Inap'} · Tahun ${ui.tahun}</p></div>`; };

VIEWS.rekap = {
  bar: () => `${barTitle('Rekapitulasi', `Penilaian Kinerja Puskesmas ${ui.tahun}`)}<div class="ab-actions">${tahunChip()}${syncBtn()}${menuBtn()}</div>`,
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
        <p class="hint left">Kategori mengikuti rumus file Excel Dinkes apa adanya. Rumus itu membandingkan cakupan pelayanan dengan 90, padahal nilainya paling tinggi 1 (100%), sehingga hasilnya selalu "Kurang".</p>` : ''}
      ${bisaMan && pi < 6 && !indikatorK(1).some(it => adaBulan(idIndikator(ui.tahun, it), P.sampai)) ? `<div class="info-bar">${icon('alert')}<span>Nilai manajemen ${P.label} diambil dari bulan <b>${BULAN_NAMA[P.sampai - 1]}</b>, dan bulan itu belum diisi.</span></div>` : ''}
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

/* ============================ Verifikasi ============================ */

const VF = [['analisa', 'Analisa'], ['kesimpulan', 'Kesimpulan'], ['rtl', 'Rencana Tindak Lanjut'], ['target_selesai', 'Target Penyelesaian']];
const verifId = kode => `v_${ui.tahun}_${ui.periode}_${kode}`;
const verifRow = kode => D().verifikasi.find(v => v.id === verifId(kode)) || {};
const verifLengkap = v => VF.every(([k]) => String(v[k] || '').trim());

VIEWS.verifikasi = {
  bar: () => `${barTitle('Verifikasi', `Tahun ${ui.tahun}`)}<div class="ab-actions">${tahunChip()}${syncBtn()}${menuBtn()}</div>`,
  body: () => {
    const pi = PERIODE.findIndex(p => p.key === ui.periode), P = PERIODE[pi], kol = VERIF_KOLOM[pi];
    const rows = rekapSaya();
    const siap = rows.filter(x => verifLengkap(verifRow(x.kode))).length;
    return `<div class="wrap lebar">${kopCetak(`Lembar Verifikasi Puskesmas — ${P.label}`)}
      ${periodeChips()}
      <p class="hint left" data-p="vn"><b>${siap} dari ${rows.length}</b> baris lengkap. Semua klaster wajib diisi oleh admin klaster.${kol !== pi ? ` Mengikuti file Excel, nilai di lembar ini diambil dari kolom <b>${PERIODE[kol].label}</b>.` : ''}</p>
      <div class="vlist">${rows.map(x => {
        const v = verifRow(x.kode), n = H().rekap[x.i][kol], ok = verifLengkap(v);
        return `<button class="vr ${x.kode.includes('.') ? '' : 'kl'}" id="v-${x.kode}" data-act="verif" data-kode="${x.kode}" data-p="v${x.kode}">
          <span class="vr-h"><b>${esc(x.kode)} ${esc(x.nama)}</b><span class="vr-n ${ambang(x.s, n)}">${fmtNilai(x.s, n)}<small>target ${x.s === 1 ? '&gt; 8,4' : '&gt; 90%'}</small></span></span>
          ${VF.some(([k]) => v[k]) ? `<span class="vr-f">${VF.map(([k, l]) => `<span><i>${l}</i>${v[k] ? teks(v[k]) : '<em>belum diisi</em>'}</span>`).join('')}</span>` : '<span class="muted small">Belum diisi</span>'}
          ${ok || !VF.some(([k]) => v[k]) ? '' : '<span class="late small">Belum lengkap</span>'}</button>`;
      }).join('')}</div>
      <div class="rk-actions no-print"><button class="btn" data-act="print">${icon('printer')} Cetak / PDF</button><button class="btn" data-act="csv-verif">${icon('download')} Unduh (CSV)</button></div></div>`;
  },
  update: r => tambal(VIEWS.verifikasi, r),
};

function verifDialog(kode) {
  const x = rekapSaya().find(y => y.kode === kode);
  if (!x) return;
  const pi = PERIODE.findIndex(p => p.key === ui.periode), v = verifRow(kode), adm = adminK(x.k);
  const id = verifId(kode); // periode/tahun bisa berganti saat dialog terbuka
  openDialog(`<h3>${esc(kode)} ${esc(x.nama)}</h3>
    <p class="small">${PERIODE[pi].label} ${ui.tahun} · Nilai <b>${fmtNilai(x.s, H().rekap[x.i][VERIF_KOLOM[pi]])}</b> · Target <b>${x.s === 1 ? '&gt; 8,4' : '&gt; 90%'}</b></p>
    ${VF.map(([k, l]) => `<label>${l}${k === 'target_selesai' ? `<input name="${k}" value="${esc(v[k])}" placeholder="Contoh: ${esc(CONTOH_VERIF[k])}" ${adm ? '' : 'readonly'}>` : `<textarea name="${k}" rows="3" maxlength="3000" placeholder="Contoh: ${esc(CONTOH_VERIF[k])}" ${adm ? '' : 'readonly'}>${esc(v[k])}</textarea>`}</label>`).join('')}
    ${adm ? '' : '<p class="muted small">Lembar verifikasi diisi admin klaster.</p>'}
    <div class="dlg-actions"><button type="button" class="btn" data-close>${adm ? 'Batal' : 'Tutup'}</button>${adm ? '<button class="btn primary" type="submit">Simpan</button>' : ''}</div>`,
  adm ? form => {
    const f = Object.fromEntries([...new FormData(form)].map(([k, z]) => [k, z.trim()]).filter(([k, z]) => z !== String(v[k] ?? '')));
    if (Object.keys(f).length) { dispatch('verif.save', { id, f }); toast('Tersimpan ✓', 'info'); }
  } : null);
}

/* ============================ Petunjuk (tab CARA PENGISIAN) ============================ */

VIEWS.petunjuk = {
  bar: () => `${barTitle('Petunjuk pengisian', 'Dari file PKP Dinas Kesehatan')}<div class="ab-actions">${syncBtn()}${menuBtn()}</div>`,
  body: () => `<div class="wrap petunjuk">
    <section class="card"><h3>Klaster 1 (Manajemen)</h3><ul><li>Pilih bulan di kanan atas, lalu beri nilai <b>0, 4, 7, atau 10</b> pada tiap indikator.</li><li>Arti tiap nilai tampil setelah nama indikator diketuk.</li><li>Nilai tribulan diambil dari bulan terakhirnya: Maret, Juni, September, Desember. Pastikan bulan itu terisi.</li></ul></section>
    <section class="card"><h3>Klaster 2, 3, 4, 5 (Pelayanan)</h3><ul><li>Admin klaster mengisi <b>total sasaran</b> setahun di awal tahun.</li><li>Anggota mengisi <b>pencapaian</b> tiap bulan. Tulis jumlah bulan itu saja, bukan akumulasi.</li><li>Target sasaran dan cakupan dihitung otomatis.</li><li>Cakupan tribulan dibandingkan dengan target setahun, jadi satu tribulan yang berjalan sesuai rencana bernilai sekitar 25%.</li></ul></section>
    <section class="card"><h3>Rekapitulasi</h3><p class="small">Terisi otomatis dari isian klaster. Tidak ada yang perlu diketik.</p></section>
    <section class="card"><h3>Verifikasi</h3><ul><li>Admin klaster wajib mengisi Analisa, Kesimpulan, Rencana Tindak Lanjut, dan Target Penyelesaian untuk semua baris klasternya, menyesuaikan Standar Akreditasi.</li><li>Contoh analisa: <i>${esc(CONTOH_VERIF.analisa)}</i></li><li>Contoh rencana: <i>${esc(CONTOH_VERIF.rtl)}</i></li></ul></section>
    <section class="card"><h3>Pengiriman laporan</h3><p class="small">Laporan PKP dikirim ke Dinas Kesehatan per tribulan, paling lambat <b>tanggal 5</b> bulan pertama tribulan berikutnya. Alamat pengiriman di file 2025: bit.ly/pelaporan-pkp2025. Tanyakan ke Dinkes bila alamat 2026 berbeda.</p></section></div>`,
};

/* ============================ Unduh CSV ============================ */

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
    ...rekapSaya().map(x => { const v = verifRow(x.kode); return [x.kode, x.nama, x.s === 1 ? '>8,4' : '>90%', fmtNilai(x.s, H().rekap[x.i][VERIF_KOLOM[pi]]), ...VF.map(([k]) => v[k])]; })]);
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
      if (kind && !adminK(klasterDariId(cardId))) {
        toast(`${f.name}: dokumen hanya bisa diunggah admin klaster. Kirim foto saja, atau minta admin klaster mengunggah dokumennya.`, 'error'); continue;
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
      await dispatch('bukti.add', { id: uid('bk'), kartu_id: cardId, judul: indikatorDari(cardId).it.nama, nama, keterangan, mime, full, thumb, ukuran });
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

/* ============================ Pengguna (admin) ============================ */

VIEWS.pengguna = {
  bar: () => `${backBtn()}${barTitle('Pengguna', `${D().users.filter(u => u.aktif === 'ya').length} dari ${MAX_USERS} aktif`)}`,
  body: () => {
    if (state.me.peran !== 'admin') return '<div class="empty"><p>Hanya admin.</p></div>';
    const users = [...D().users].sort((a, b) => (a.aktif === b.aktif ? a.nama.localeCompare(b.nama) : a.aktif === 'ya' ? -1 : 1));
    return `<div class="wrap">
      <div class="info-bar">${icon('users')}<span><b>Admin</b>: semua klaster & pengguna. <b>Anggota</b>: mengisi nilai dan pencapaian di klaster yang diikuti; <b>Admin klaster</b> juga mengisi sasaran, target, dan verifikasi. <b>Pengamat</b>: hanya melihat & menulis catatan.</span></div>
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
  const mems = membersOf(b.id);
  const nonMembers = D().users.filter(u => u.aktif === 'ya' && u.peran !== 'admin' && !mems.some(m => m.user_id === u.id));
  const dlg = openDialog(`
    <h3>Kelola klaster ${klasterPapan(b)}</h3>
    <label>Nama klaster *<input name="nama" required value="${esc(b.nama)}"></label>
    <label>Deskripsi<input name="deskripsi" value="${esc(b.deskripsi)}"></label>
    <div class="colors">${BOARD_COLORS.map(c => `<label class="swatch" style="--c:${c}"><input type="radio" name="warna" value="${c}" ${b.warna === c ? 'checked' : ''}></label>`).join('')}</div>
        <h4>Anggota klaster</h4>
    <p class="muted small">Admin otomatis bisa mengakses semua klaster.</p>
    <div class="mem-list">${mems.map(m => { const u = userById(m.user_id) || { nama: '?' }; return `<div class="mem-row">${avatar(m.user_id, 'sm')}<span>${esc(u.nama)}<br><span class="muted small">${esc(u.jabatan || '')}</span></span>
      <select data-mem="${m.user_id}" aria-label="Peran ${esc(u.nama)}">${['admin', 'anggota', 'pengamat'].map(r => `<option value="${r}" ${m.peran === r ? 'selected' : ''}>${ROLE_LABEL[r]}</option>`).join('')}<option value="">— Keluarkan —</option></select></div>`; }).join('') || '<p class="muted small">Belum ada anggota.</p>'}</div>
    ${nonMembers.length ? `<div class="add-mem"><select id="new-mem" aria-label="Pilih pengguna"><option value="">+ Tambah anggota…</option>${nonMembers.map(u => `<option value="${u.id}">${esc(u.nama)}${u.peran === 'pengamat' ? ' (pengamat)' : ''}</option>`).join('')}</select>
      <div class="row"><select id="new-mem-role" aria-label="Peran"><option value="anggota">Anggota</option><option value="admin">Admin klaster</option><option value="pengamat">Pengamat</option></select><button type="button" class="btn sm" data-add-mem>Tambah</button></div></div>` : ''}
    <div class="dlg-actions"><button type="button" class="btn" data-close>Tutup</button><button class="btn primary" type="submit">Simpan</button></div>`,
  async form => {
    const fd = Object.fromEntries(new FormData(form));
    if (!new RegExp(`klaster\\s*${klasterPapan(b)}(?!\\d)`, 'i').test(fd.nama)) throw new Error(`Nama harus memuat "Klaster ${klasterPapan(b)}" agar indikatornya tetap terhubung.`);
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
}

/* ============================ Menu ⋮, PIN, bulan ============================ */

function menuSheet() {
  const me = state.me;
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const items = [
    ...(me.peran === 'admin' ? [{ label: 'Pengguna', icon: 'users', run: () => go('#/pengguna') }, ...(serverSiap() ? [{ label: `Identitas puskesmas ${ui.tahun}`, icon: 'board', run: profilDialog }] : [])] : []),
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

function profilDialog() {
  const p = profil(), id = `f_${ui.tahun}`;
  openDialog(`<h3>${icon('board')} Identitas puskesmas ${ui.tahun}</h3>
    <label>Puskesmas<input name="puskesmas" value="${esc(p.puskesmas)}"></label>
    <label>Kecamatan<input name="kecamatan" value="${esc(p.kecamatan)}"></label>
    <label>Kabupaten<input name="kabupaten" value="${esc(p.kabupaten)}"></label>
    <label>Tipe puskesmas<select name="tipe"><option value="1" ${p.tipe !== '2' ? 'selected' : ''}>1. Rawat Inap</option><option value="2" ${p.tipe === '2' ? 'selected' : ''}>2. Non Rawat Inap</option></select></label>
    <p class="muted small">Untuk Non Rawat Inap, indikator Rawat Inap disembunyikan dan tidak menjadi pembagi nilai.</p>
    <div class="dlg-actions"><button type="button" class="btn" data-close>Batal</button><button class="btn primary" type="submit">Simpan</button></div>`,
  form => { dispatch('profil.save', { id, f: Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, v.trim()])) }); toast('Tersimpan ✓', 'info'); });
}

function periodPickDialog() {
  let year = ui.tahun;
  const draw = () => `<h3>Bulan pengisian</h3>
    <div class="year-nav"><button type="button" class="ab-btn dark" data-y="-1" aria-label="Tahun sebelumnya" ${year <= TAHUN_AWAL ? 'disabled' : ''}>${icon('chevL')}</button><b>${year}</b><button type="button" class="ab-btn dark" data-y="1" aria-label="Tahun berikutnya">${icon('chevR')}</button></div>
    <div class="month-pick">${BLN.map((m, i) => `<button type="button" class="mp ${year === ui.tahun && i + 1 === ui.bulan ? 'on' : ''}" data-b="${i + 1}">${m}</button>`).join('')}</div>
    <div class="dlg-actions"><button type="button" class="btn" data-close>Tutup</button></div>`;
  const dlg = openDialog(draw());
  dlg.addEventListener('click', e => {
    const y = e.target.closest('[data-y]');
    if (y) { year += Number(y.dataset.y); dlg.innerHTML = draw(); return; }
    const b = e.target.closest('[data-b]');
    if (!b) return;
    const lama = ui.tahun;
    ui.tahun = year; ui.bulan = Number(b.dataset.b);
    ui.periode = `t${Math.ceil(ui.bulan / 3)}`;
    closeDialog();
    const r = parseRoute(); // layar indikator memuat tahun di alamatnya
    if (r.view === 'i' && lama !== year) go(`#/i/${r.id.replace(/^p_\d{4}/, `p_${year}`)}`); else render(true);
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
  const a = e.target.closest('[data-act]');
  if (!a || dialogRoot.contains(a)) return;
  switch (a.dataset.act) {
    case 'back': goBack(); break;
    case 'sync': sync(); toast(state.online ? (state.pending ? `Mengirim ${state.pending} perubahan…` : 'Memeriksa data terbaru…') : 'Sedang offline. Perubahan dikirim otomatis saat ada sinyal.'); break;
    case 'menu': menuSheet(); break;
    case 'period-pick': periodPickDialog(); break;
    case 'periode': ui.periode = a.dataset.k; render(true); break;
    case 'bulan': ui.bulan = Number(a.dataset.b); render(true); break;
    case 'filter': ui.filter = a.dataset.f; render(true); break;
    case 'skor': simpanIsian(a.dataset.id, `b${ui.bulan}`, a.getAttribute('aria-pressed') === 'true' ? '' : a.dataset.v); break;
    case 'verif': verifDialog(a.dataset.kode); break;
    case 'bukti-view': viewBukti(a.dataset.bid); break;
    case 'bukti-del': { const bk = D().bukti.find(x => x.id === a.dataset.bid); const what = bk && isDocName(bk.nama) ? `dokumen "${bk.nama}"` : 'foto ini';
      if (confirm(`Hapus ${what}? (Berkas asli tetap tersimpan di Google Drive.)`)) dispatch('bukti.del', { id: a.dataset.bid }); break; }
    case 'board-settings': boardDialog(boardById(a.dataset.id)); break;
    case 'user-new': userDialog(null); break;
    case 'user-edit': userDialog(userById(a.dataset.uid)); break;
    case 'print': window.print(); break;
    case 'csv-rekap': csvRekap(); break;
    case 'csv-isian': csvIsian(); break;
    case 'csv-verif': csvVerif(); break;
    case 'reset-demo': if (confirm('Atur ulang semua data demo ke kondisi awal?')) resetDemo(); break;
    default: break;
  }
});

document.addEventListener('change', e => {
  const el = e.target;
  if (!el.dataset || !el.dataset.isi || el.readOnly) return;
  if (!simpanIsian(el.dataset.id, el.dataset.isi, el.value)) el.value = el.defaultValue;
});
// Enter di kolom angka: simpan dan pindah ke kolom berikutnya.
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || !e.target.matches('.angka')) return;
  e.preventDefault();
  const semua = [...app.querySelectorAll('.angka:not([readonly])')];
  const next = semua[semua.indexOf(e.target) + 1];
  if (next) { next.focus(); next.select(); } else e.target.blur();
});
document.addEventListener('input', e => {
  if (e.target.id === 'q') { ui.search = e.target.value; render(true); }
});

window.addEventListener('hashchange', () => { navDepth++; const v = parseRoute().view; if (v === 'beranda') { ui.search = ''; ui.filter = 'semua'; } render(); });
window.addEventListener('rpk-error', e => toast(e.detail, 'error'));
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; });
let wasWide = wide();
window.addEventListener('resize', () => { if (wide() !== wasWide) { wasWide = wide(); render(true); } });

subscribe(() => { memo = null; render(); });
init().then(() => render(true)).catch(err => {
  app.innerHTML = `<div class="empty">Gagal memulai aplikasi: ${esc(err.message)}</div>`;
  console.error(err);
});
