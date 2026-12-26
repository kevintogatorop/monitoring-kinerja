// Titik mulai aplikasi: memasang fitur, kait kerangka, dan event global. Logika ada di folder inti/, data/, ui/, fitur/.
import { state, subscribe, init } from './data/store.js';
import { esc } from './inti/format.js';
import { app, kartuSiap } from './ui/konteks.js';
import { dialogRoot, toast } from './ui/dialog.js';
import { AKSI, kait, render, pasangRouter } from './ui/kerangka.js';
import { renderLogin } from './fitur/akun/masuk.js';
import { loadThumbs } from './fitur/berkas/berkas.js';
import { lupakanHitung } from './fitur/kinerja/pkp.js';
import { pasangIsian } from './fitur/kinerja/isian.js';

// Tiap modul fitur mendaftarkan layarnya (VIEWS) dan aksinya (AKSI) saat diimpor.
import { kartuPantau } from './fitur/tugas/tugas.js';
import { jumlahLencana } from './fitur/arahan/baca.js';
import './fitur/arahan/arahan.js';
import './fitur/beranda/kapus.js';
import './fitur/papan/papan.js';
import './fitur/papan/kartu.js';
import './fitur/papan/kartu-dialog.js';
import './fitur/papan/aksi.js';
import './fitur/impor/impor-dialog.js';
import './fitur/akun/menu.js';
import './fitur/admin/pengguna.js';
import './fitur/admin/klaster.js';
import './fitur/kinerja/beranda.js';
import './fitur/kinerja/klaster.js';
import './fitur/kinerja/indikator.js';
import './fitur/kinerja/rekap.js';
import './fitur/kinerja/verifikasi.js';
import './fitur/kinerja/petunjuk.js';
import './fitur/kinerja/unduh.js';

kait.login = renderLogin;
kait.setelahGambar = loadThumbs;
// Kepala Puskesmas (admin utama) membuka Beranda pemantauan; peran lain membuka daftar Tugas.
// Angka di tab pertama: arahan yang belum dijawab + kegiatan dengan kabar baru.
kait.lencana = () => (state.me && kartuSiap() ? jumlahLencana(kartuPantau()) : 0);
kait.awal = () => (state.me && state.me.peran === 'admin' ? { view: 'beranda', label: 'Beranda', ikon: 'home' } : { view: 'tugas', label: 'Tugas', ikon: 'list' });

// Satu pendengar klik untuk semua tombol ber-atribut data-act (di luar dialog).
document.addEventListener('click', e => {
  const a = e.target.closest('[data-act]');
  if (!a || dialogRoot.contains(a)) return;
  const aksi = AKSI[a.dataset.act];
  if (aksi) aksi(a);
});
pasangIsian();
pasangRouter();
window.addEventListener('rpk-error', e => toast(e.detail, 'error'));

/** Angka yang sama di ikon aplikasi terpasang (bila perangkat mendukung). */
function lencanaIkon() {
  if (!('setAppBadge' in navigator)) return;
  const n = kait.lencana();
  (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {});
}
subscribe(() => { lupakanHitung(); render(); lencanaIkon(); });
window.addEventListener('hashchange', () => setTimeout(lencanaIkon, 0));
init().then(() => { render(true); lencanaIkon(); }).catch(err => {
  app.innerHTML = `<div class="empty">Gagal memulai aplikasi: ${esc(err.message)}</div>`;
  console.error(err);
});
