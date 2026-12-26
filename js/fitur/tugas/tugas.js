// Layar pertama (#/): daftar tugas seperti daftar chat. Koordinator & Kapus juga melihat "Perlu diperiksa" dan "Terlambat".
import { state } from '../../data/store.js';
import { esc } from '../../inti/format.js';
import { boardRole } from '../../inti/izin.js';
import { urutkan } from '../../inti/kartu.js';
import { icon } from '../../ui/ikon.js';
import { render, syncBtn, VIEWS } from '../../ui/kerangka.js';
import { APP_NAME, D, kartuSiap } from '../../ui/konteks.js';
import { barisKartu, hariIni, papanKelola, penanda, semuaKartu } from '../papan/pilih.js';
import { pesanServerLama } from '../papan/papan.js';
import { tenggatDekat } from '../../inti/arahan.js';
import { bannerArahan } from '../arahan/arahan.js';
import { arahanMenunggu, kabarBaru } from '../arahan/baca.js';

const AKTIF = new Set(['belum', 'berjalan', 'diperiksa']);
// kegiatan dengan arahan baru naik paling atas, lalu yang punya kabar baru (seperti chat WhatsApp)
const bobot = c => (arahanMenunggu(c.id) ? 2 : kabarBaru(c.id) ? 1 : 0);
const naikkan = list => list.map((c, i) => [bobot(c), i, c]).sort((a, z) => z[0] - a[0] || a[1] - z[1]).map(x => x[2]);

/** Kegiatan yang kabarnya dipantau pengguna ini: tugas saya + kegiatan aktif di klaster yang saya kelola. */
export function kartuPantau() {
  const kelola = new Set(papanKelola().map(b => b.id));
  return semuaKartu().filter(c => AKTIF.has(c.status) && (c.pj_id === state.me.id || kelola.has(c.board_id)));
}

/** Bilah pengingat tenggat untuk tugas saya. */
function pengingat(saya, hari) {
  const telat = saya.filter(c => penanda(c).telat).length;
  const dekat = saya.filter(c => tenggatDekat(c, hari)).length;
  if (!telat && !dekat) return '';
  const isi = [telat && `<b>${telat} tugas lewat tenggat</b>`, dekat && `${dekat} tugas bertenggat 3 hari lagi atau kurang`].filter(Boolean).join(' · ');
  return `<div class="info-bar ${telat ? 'bahaya' : 'peringatan'}" data-p="ingat">${icon('bell')}<span>${isi}. Laporkan kemajuannya hari ini.</span></div>`;
}

function bagian(judul, list, kosong, id) {
  if (!list.length && !kosong) return '';
  return `<h2 class="sec" data-p="h-${id}">${judul}<span class="sec-n">${list.length}</span></h2>
    ${list.length ? `<div class="list" data-p="l-${id}">${list.map(barisKartu).join('')}</div>` : `<p class="hint left" data-p="l-${id}">${kosong}</p>`}`;
}

VIEWS.tugas = {
  bar: () => `<div class="ab-brand"><img src="icons/icon-192.png" alt=""><h1 class="brand">${esc(APP_NAME)}</h1></div><div class="ab-actions">${syncBtn()}</div>`,
  body: () => {
    if (!kartuSiap()) return pesanServerLama();
    const me = state.me, hari = hariIni();
    const kelola = new Set(papanKelola().map(b => b.id));
    const semua = semuaKartu();
    const saya = naikkan(urutkan(semua.filter(c => c.pj_id === me.id && AKTIF.has(c.status)), hari));
    const tunggu = saya.filter(c => c.status === 'diperiksa');
    const kerjakan = saya.filter(c => c.status !== 'diperiksa');
    const diperiksa = naikkan(urutkan(semua.filter(c => kelola.has(c.board_id) && c.status === 'diperiksa'), hari));
    const telat = urutkan(semua.filter(c => kelola.has(c.board_id) && c.pj_id && c.pj_id !== me.id && penanda(c).telat), hari);
    const pengamatSaja = !kelola.size && D().boards.every(b => boardRole(me, b.id, D().members) !== 'anggota');
    if (pengamatSaja && !saya.length) return `<div class="wrap"><div class="info-bar">${icon('eye')}<span>Anda <b>pengamat</b>. Buka tab <b>Papan</b> untuk melihat kegiatan tiap klaster.</span></div></div>`;
    return `<div class="wrap">
      ${bannerArahan()}${pengingat(kerjakan, hari)}
      ${kelola.size ? bagian('Perlu diperiksa', diperiksa, 'Tidak ada laporan yang menunggu. 👍', 'periksa') : ''}
      ${bagian('Tugas saya', kerjakan, kelola.size ? '' : 'Belum ada tugas untuk Anda. 🎉', 'saya')}
      ${bagian('Menunggu diperiksa', tunggu, '', 'tunggu')}
      ${kelola.size ? bagian('Terlambat di klaster saya', telat, '', 'telat') : ''}
      ${kelola.size ? '<p class="hint">Ketuk tombol hijau + untuk membuat kegiatan baru.</p>' : ''}</div>`;
  },
  fab: () => (kartuSiap() && papanKelola().length ? `<button class="fab" data-act="kartu-baru" aria-label="Kegiatan baru">${icon('plus')}</button>` : ''),
  update: () => render(true), // bagian bisa muncul/hilang: gambar ulang (posisi gulir tetap)
};
