// Arahan Kapus/koordinator: disematkan di kegiatan, atau dikirim ke satu klaster (#/arahan/<klaster>).
// Penerima menjawab "Siap, dimengerti"; pengirim melihat siapa yang sudah membaca. Pengingat lewat WhatsApp.
import { dispatch, state } from '../../data/store.js';
import { esc, fmtDate, fmtTime, uid } from '../../inti/format.js';
import { daftarArahan, idArahanKlaster, pembaca, teksPengingat } from '../../inti/arahan.js';
import { openDialog, toast } from '../../ui/dialog.js';
import { icon } from '../../ui/ikon.js';
import { AKSI, backBtn, barTitle, kait, render, syncBtn, VIEWS } from '../../ui/kerangka.js';
import { adminK, boardAv, D, firstName, kartuById, kartuSiap, membersOf, papanK, peranK, teks, userById } from '../../ui/konteks.js';
import { arahanKlasterMenunggu, arahanMenunggu, tandaiDibuka } from './baca.js';
import { gulirKeBawah } from '../percakapan/composer.js';
import { peranSaya, penanda } from '../papan/pilih.js';

const tautan = hash => `${location.origin}${location.pathname}${hash}`;
const bukaWa = pesan => window.open(`https://wa.me/?text=${encodeURIComponent(pesan)}`, '_blank', 'noopener');

/** Penerima arahan klaster: anggota & koordinator klaster yang aktif, selain pengirim. */
function penerimaKlaster(k, kecuali) {
  const b = papanK(k);
  const ids = new Set(membersOf(b.id).filter(m => m.peran !== 'pengamat').map(m => m.user_id));
  ids.delete(kecuali);
  return [...ids].map(userById).filter(u => u && u.aktif !== 'tidak');
}

function kirimArahan(ruang, isi) {
  dispatch('note.add', { id: uid('n'), kartu_id: ruang, tipe: 'arahan', isi });
}
export function siap(a) {
  dispatch('note.add', { id: uid('n'), kartu_id: a.kartu_id, tipe: 'dibaca', isi: a.id });
  toast('Terima kasih. Pemberi arahan melihat Anda sudah membaca.');
}

/* ---------- arahan pada satu kegiatan ---------- */

/** Kotak arahan yang disematkan di atas kartu kegiatan. */
export function sematanKartu(c) {
  const list = daftarArahan(D().notes, c.id);
  if (!list.length) return '';
  const a = list[list.length - 1], u = userById(a.user_id);
  const pj = c.pj_id && pembaca(D().notes, a).get(c.pj_id);
  const tunggu = arahanMenunggu(c.id) && c.pj_id === state.me.id;
  return `<div class="sematan ${tunggu ? 'baru' : ''}">
    <p class="sm-kepala">${icon('pin')}<b>Arahan ${esc(u ? firstName(u) : '')}</b><span>${fmtTime(a.waktu)}</span></p>
    <p class="sm-isi">${teks(a.isi)}</p>
    ${tunggu ? `<button class="btn primary sm" data-act="arahan-siap" data-nid="${a.id}">${icon('check')}Siap, dimengerti</button>`
      : c.pj_id && c.pj_id !== a.user_id ? `<p class="sm-status ${pj ? 'ok' : ''}">${pj ? `${icon('check')}Dibaca ${esc(firstName(userById(c.pj_id)))} · ${fmtTime(pj)}` : `${icon('clock')}Belum dibaca penanggung jawab`}</p>` : ''}</div>`;
}

/** Tombol kecil di kartu untuk koordinator/Kapus: beri arahan & ingatkan PJ lewat WhatsApp. */
export function tombolArahan(c) {
  if (peranSaya(c) !== 'admin' || c.pj_id === state.me.id) return '';
  return `<div class="sm-tombol"><button class="btn sm" data-act="arahan-beri" data-id="${c.id}">${icon('pin')}Beri arahan</button>
    ${c.pj_id && ['belum', 'berjalan'].includes(c.status) ? `<button class="btn sm" data-act="ingatkan-wa" data-id="${c.id}">${icon('bell')}Ingatkan lewat WhatsApp</button>` : ''}</div>`;
}

AKSI['arahan-beri'] = el => {
  const c = kartuById(el.dataset.id);
  if (!c) return;
  const pj = userById(c.pj_id);
  openDialog(`<h3>Beri arahan</h3><p class="small">${esc(c.judul)}</p>
    <label>Arahan untuk ${esc(pj ? pj.nama : 'penanggung jawab')} *<textarea name="isi" rows="4" maxlength="2000" required placeholder="Contoh: Tolong selesaikan sebelum Jumat, libatkan kader posyandu."></textarea></label>
    <p class="hint left">Arahan disematkan di atas kegiatan. Penanggung jawab menjawab "Siap, dimengerti", dan Anda melihat kapan ia membacanya.</p>
    <div class="dlg-actions"><button type="button" class="btn" data-close>Batal</button><button class="btn primary" type="submit">${icon('send')}Kirim arahan</button></div>`,
  form => { kirimArahan(c.id, new FormData(form).get('isi').trim()); toast('Arahan terkirim dan disematkan.'); });
};

AKSI['arahan-siap'] = el => {
  const a = D().notes.find(n => n.id === el.dataset.nid);
  if (a) siap(a);
};

AKSI['ingatkan-wa'] = el => {
  const c = kartuById(el.dataset.id);
  if (!c) return;
  const u = userById(c.pj_id);
  bukaWa(teksPengingat({ nama: u ? firstName(u) : '', judul: c.judul, tenggat: c.tgl_target ? fmtDate(c.tgl_target, true) : '-', telat: penanda(c).telat, tautan: tautan(`#/k/${c.id}`) }));
};

/* ---------- arahan klaster ---------- */

/** Kotak arahan klaster yang belum dijawab, di atas daftar Tugas. */
export function bannerArahan() {
  return arahanKlasterMenunggu().map(({ k, a }) => {
    const u = userById(a.user_id);
    return `<div class="sematan baru" data-p="ar-${a.id}">
      <p class="sm-kepala">${boardAv(k, 'xs')}<b>Arahan Klaster ${k}${u ? ` · ${esc(firstName(u))}` : ''}</b><span>${fmtTime(a.waktu)}</span></p>
      <p class="sm-isi clamp3">${teks(a.isi)}</p>
      <div class="sm-tombol"><button class="btn primary sm" data-act="arahan-siap" data-nid="${a.id}">${icon('check')}Siap, dimengerti</button><a class="btn sm" href="#/arahan/${k}">Lihat semua</a></div></div>`;
  }).join('');
}

function satuArahan(a, k) {
  const u = userById(a.user_id), mine = a.user_id === state.me.id;
  const baca = pembaca(D().notes, a);
  const penerima = penerimaKlaster(k, a.user_id);
  const sudah = penerima.filter(p => baca.has(p.id)), belum = penerima.filter(p => !baca.has(p.id));
  const tunggu = !mine && !baca.has(state.me.id) && state.me.peran !== 'admin' && ['admin', 'anggota'].includes(peranK(k));
  return `<div class="sematan arsip-arahan ${tunggu ? 'baru' : ''}">
    <p class="sm-kepala">${icon('pin')}<b>${esc(u ? u.nama : '?')}</b><span>${fmtTime(a.waktu)}</span></p>
    <p class="sm-isi">${teks(a.isi)}</p>
    ${tunggu ? `<button class="btn primary sm" data-act="arahan-siap" data-nid="${a.id}">${icon('check')}Siap, dimengerti</button>` : ''}
    ${adminK(k) ? `<details class="sm-baca"><summary>${icon('check')}Dibaca ${sudah.length} dari ${penerima.length}</summary>
        ${sudah.length ? `<p class="small"><b>Sudah:</b> ${sudah.map(p => esc(p.nama)).join(', ')}</p>` : ''}
        ${belum.length ? `<p class="small late"><b>Belum:</b> ${belum.map(p => esc(p.nama)).join(', ')}</p>` : ''}</details>
      <button class="btn sm" data-act="arahan-bagikan" data-nid="${a.id}" data-k="${k}">${icon('send')}Bagikan ke grup WhatsApp</button>` : ''}</div>`;
}

VIEWS.arahan = {
  get tab() { return kait.awal().view; },
  induk: r => (state.me.peran === 'admin' ? `#/pantau/${r.id}` : `#/papan/${r.id}`),
  bar: r => `${backBtn()}${boardAv(r.id, 'sm')}${barTitle(`Arahan Klaster ${esc(r.id)}`, esc(papanK(r.id).nama))}<div class="ab-actions">${syncBtn()}</div>`,
  mainClass: () => 'chat-main',
  body: r => {
    if (!kartuSiap()) return '<div class="empty"><p>Arahan aktif setelah admin memasang Code.gs terbaru.</p></div>';
    const list = daftarArahan(D().notes, idArahanKlaster(r.id));
    return `<div class="wrap arahan-wrap">${list.length ? list.map(a => satuArahan(a, r.id)).join('') : `<div class="empty small-empty">${icon('pin', 'big')}<p>Belum ada arahan untuk klaster ini.</p></div>`}
      ${adminK(r.id) ? '<p class="hint">Arahan tampil di atas daftar Tugas semua anggota klaster sampai mereka menjawab "Siap, dimengerti".</p>' : ''}</div>`;
  },
  footer: r => (adminK(r.id) && kartuSiap() ? `<form class="composer" id="f-arahan"><div class="cbox"><textarea id="msg" name="isi" rows="1" maxlength="2000" placeholder="Tulis arahan untuk seluruh klaster…"></textarea></div><button class="send" type="submit" aria-label="Kirim arahan">${icon('send')}</button></form>` : ''),
  mount: (r, sama) => {
    tandaiDibuka(idArahanKlaster(r.id));
    if (!sama) gulirKeBawah();
    const f = document.getElementById('f-arahan');
    if (!f) return;
    const ta = f.querySelector('textarea');
    ta.addEventListener('input', () => { ta.style.height = 'auto'; ta.style.height = `${Math.min(ta.scrollHeight, 120)}px`; });
    f.addEventListener('submit', e => {
      e.preventDefault();
      const isi = ta.value.trim();
      if (!isi) return;
      kirimArahan(idArahanKlaster(r.id), isi);
      ta.value = '';
      toast('Arahan terkirim ke seluruh klaster.');
    });
  },
  update: r => {
    const ta = document.getElementById('msg');
    const draf = ta ? ta.value : '';
    const buka = [...document.querySelectorAll('.sm-baca')].map(d => d.open);
    render(true);
    document.querySelectorAll('.sm-baca').forEach((d, i) => { if (buka[i]) d.open = true; });
    const baru = document.getElementById('msg');
    if (baru && draf) baru.value = draf;
    tandaiDibuka(idArahanKlaster(r.id));
  },
};

AKSI['arahan-bagikan'] = el => {
  const a = D().notes.find(n => n.id === el.dataset.nid);
  if (!a) return;
  bukaWa(`Arahan Klaster ${el.dataset.k}:\n${a.isi}\n\nMohon buka aplikasi dan tekan "Siap, dimengerti": ${tautan(`#/arahan/${el.dataset.k}`)}`);
};

/** Tombol menuju ruang arahan klaster (di halaman klaster Kapus dan papan koordinator). */
export const tombolArahanKlaster = k => `<a class="btn" href="#/arahan/${k}">${icon('pin')}Arahan klaster</a>`;
