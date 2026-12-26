// Tab Saya (akun & pengaturan), dialog ganti PIN, identitas puskesmas, pilih bulan.
import { adminCall, dispatch, logout, resetDemo, state, sync } from '../../data/store.js';
import { BLN, esc, fmtTime } from '../../inti/format.js';
import { ROLE_LABEL } from '../../inti/izin.js';
import { closeDialog, openDialog, toast } from '../../ui/dialog.js';
import { icon } from '../../ui/ikon.js';
import { AKSI, barTitle, go, parseRoute, render, syncBtn, tambal, VIEWS } from '../../ui/kerangka.js';
import { avatar, profil, serverSiap, TAHUN_AWAL, ui } from '../../ui/konteks.js';

let installPrompt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; });

// Tab Saya: akun, sinkron, pasang di HP, ganti PIN, pengguna & identitas (admin), keluar.
function itemSaya() {
  const me = state.me;
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  return [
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
}

VIEWS.saya = {
  bar: () => `${barTitle('Saya')}<div class="ab-actions">${syncBtn()}</div>`,
  body: () => {
    const me = state.me;
    return `<div class="wrap"><section class="card"><div class="acct">${avatar(me.id, 'lg')}<div><b>${esc(me.nama)}</b><p class="muted small">${esc(me.jabatan || '')} · ${esc(ROLE_LABEL[me.peran])}<br>${esc(me.email || '')}</p></div></div>
      <p class="muted small sync-line" data-p="sync">${state.pending ? `${state.pending} perubahan menunggu dikirim.` : 'Semua perubahan sudah terkirim.'}${state.lastSync ? ` Sinkron terakhir ${fmtTime(state.lastSync)}.` : ''}</p></section>
      <div class="list">${itemSaya().map((it, i) => `<button class="li saya-li" data-act="saya" data-i="${i}" ${it.color ? `style="--ic:${it.color}"` : ''}>${icon(it.icon)}<span class="li-body"><b class="li-title">${esc(it.label)}</b></span>${icon('chevR', 'muted')}</button>`).join('')}</div></div>`;
  },
  update: r => tambal(VIEWS.saya, r),
};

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

AKSI.menu = () => go('#/saya');
AKSI.saya = a => { const it = itemSaya()[Number(a.dataset.i)]; if (it) it.run(); };
AKSI['period-pick'] = () => periodPickDialog();
AKSI['reset-demo'] = () => { if (confirm('Atur ulang semua data demo ke kondisi awal?')) resetDemo(); };
