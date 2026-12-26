// Kerangka layar: rute, gambar ulang, bilah atas/bawah, dan daftar layar (VIEWS) serta aksi (AKSI).
import { state, sync } from '../data/store.js';
import { BLN, esc } from '../inti/format.js';
import { toast } from './dialog.js';
import { icon } from './ikon.js';
import { app, serverSiap, ui, wide } from './konteks.js';

let lastKey = null;
let navDepth = 0;

export function parseRoute() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  return { view: parts[0] || kait.awal().view, id: parts[1] || null, sub: parts[2] || null };
}
export const go = hash => { location.hash = hash; };
// Layar induk untuk tombol kembali saat aplikasi dibuka langsung di alamat itu (tanpa riwayat). Tiap layar boleh memberi `induk(r)`.
function parentOf(r) {
  const V = VIEWS[r.view];
  return V && V.induk ? V.induk(r) : '#/';
}
function goBack() {
  if (navDepth > 0) history.back();
  else go(parentOf(parseRoute()));
}

export const VIEWS = {};

const teksBilah = () => (state.syncing ? 'Memuat data PKP…' : !state.online ? 'Perlu internet sekali untuk memuat data PKP.' : 'Server belum diperbarui ke versi PKP. Pengisian dikunci sampai admin memasang Code.gs terbaru.');

export function render(force) {
  if (!state.me || !state.data || state.needLogin) { lastKey = null; kait.login(); return; }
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
    ${V.sub ? V.sub(r) : ''}
    <main class="main ${V.mainClass ? V.mainClass(r) : ''}" data-keep="main">${V.body(r)}</main>
    ${V.footer ? V.footer(r) : bottomNav(V.tab || r.view)}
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
  kait.setelahGambar(app);
}

// Perbarui hanya bagian [data-p] yang berubah, supaya kolom yang sedang diketik dan posisi gulir tidak terganggu saat data disinkronkan.
export function tambal(V, r) {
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
  kait.setelahGambar(app);
}

// Empat tab seperti WhatsApp. Layar menandai tabnya lewat `tab` (mis. layar indikator termasuk tab Kinerja).
// Tab pertama mengikuti peran (lihat kait.awal): Kepala Puskesmas → Beranda, lainnya → Tugas.
function bottomNav(aktif) {
  const a = kait.awal();
  const tab = [[a.view, '#/', a.ikon, a.label], ['papan', '#/papan', 'board', 'Papan'], ['kinerja', '#/kinerja', 'chart', 'Kinerja'], ['saya', '#/saya', 'user', 'Saya']];
  const n = kait.lencana();
  const angka = k => (k === a.view && n ? `<span class="bn-badge">${n > 99 ? '99+' : n}</span>` : '');
  return `<nav class="bottomnav">${tab.map(([k, h, ic, l]) => `<a href="${h}" class="${aktif === k ? 'on' : ''}"><span class="bn-ic">${icon(ic)}${angka(k)}</span><span>${l}</span></a>`).join('')}</nav>`;
}

export function syncBtn() {
  let cls = 'ok', ic = 'cloud';
  if (state.syncing) { cls = 'busy'; ic = 'refresh'; } else if (!state.online) { cls = 'off'; ic = 'cloudoff'; }
  const badge = state.pending ? `<span class="ab-badge">${state.pending}</span>` : '';
  const label = state.syncing ? 'Menyinkron' : !state.online ? `Offline${state.pending ? `, ${state.pending} menunggu` : ''}` : state.pending ? `${state.pending} menunggu dikirim` : 'Tersinkron';
  return `<button class="ab-btn sync ${cls}" data-act="sync" title="${esc(label)}" aria-label="${esc(label)}">${icon(ic)}${badge}</button>`;
}
export const periodChip = () => `<button class="period-chip" data-act="period-pick" aria-label="Pilih bulan pengisian">${BLN[ui.bulan - 1]} ${ui.tahun}${icon('chevD')}</button>`;
export const tahunChip = () => `<button class="period-chip" data-act="period-pick" aria-label="Pilih tahun">${ui.tahun}${icon('chevD')}</button>`;
export const menuBtn = () => `<button class="ab-btn" data-act="menu" aria-label="Menu">${icon('dots', 'dots')}</button>`;
export const backBtn = () => `<button class="ab-btn" data-act="back" aria-label="Kembali">${icon('back')}</button>`;
export const barTitle = (title, sub) => `<div class="ab-title"><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div>`;

export const AKSI = {}; // nama data-act -> fungsi(el); diisi oleh tiap fitur
/** Fitur lain mengisi kait ini (lihat main.js) supaya kerangka tidak bergantung pada fitur. */
export const kait = { login: () => {}, setelahGambar: () => {}, awal: () => ({ view: 'tugas', label: 'Tugas', ikon: 'list' }), lencana: () => 0 };

AKSI.back = () => goBack();
AKSI.sync = () => { sync(); toast(state.online ? (state.pending ? `Mengirim ${state.pending} perubahan…` : 'Memeriksa data terbaru…') : 'Sedang offline. Perubahan dikirim otomatis saat ada sinyal.'); };

export function pasangRouter() {
  window.addEventListener('hashchange', () => { navDepth++; const v = parseRoute().view; if (v === 'kinerja') { ui.search = ''; ui.filter = 'semua'; } render(); });
  let wasWide = wide();
  window.addEventListener('resize', () => { if (wide() !== wasWide) { wasWide = wide(); render(true); } });
}
