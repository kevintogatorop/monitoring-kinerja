// Satu kegiatan = satu ruang chat (#/k/<id>): ringkasan & checklist di atas, linimasa, tombol besar sesuai peran, kotak tulis.
// #/k/<id>/info: rincian lengkap (termasuk isian RPK lama) dan tombol ubah untuk koordinator.
import { dispatch } from '../../data/store.js';
import { esc, fmtDate, fmtTime, uid } from '../../inti/format.js';
import { aksiKartu, bacaChecklist, indikatorKartu, labelStatus, progres } from '../../inti/kartu.js';
import { ringkasIndikator } from '../kinerja/pkp.js';
import { icon } from '../../ui/ikon.js';
import { backBtn, barTitle, render, syncBtn, VIEWS } from '../../ui/kerangka.js';
import { app, boardAv, buktiOf, kartuById, kartuSiap, teks, userById } from '../../ui/konteks.js';
import { uploadFiles } from '../berkas/berkas.js';
import { chatSig, composerHtml, gulirKeBawah, pasangComposer, perbaruiChat } from '../percakapan/composer.js';
import { timeline } from '../percakapan/timeline.js';
import { klasterKartu, namaPj, penanda, peranSaya, teksTenggat } from './pilih.js';
import { pesanServerLama } from './papan.js';
import { sematanKartu, tombolArahan } from '../arahan/arahan.js';
import { tandaiDibuka } from '../arahan/baca.js';

const cari = r => (kartuSiap() ? kartuById(r.id) : null);
const bisaKerja = c => ['admin', 'pj'].includes(peranSaya(c));

/** Indikator PKP yang didukung kegiatan ini, dengan nilainya pada periode terpilih. Ketuk untuk membuka indikatornya. */
function chipIndikator(c) {
  const list = indikatorKartu(c).map(id => [id, ringkasIndikator(id)]).filter(([, x]) => x);
  if (!list.length) return '';
  return `<div class="ind-chips">${list.map(([id, x]) => `<a class="ind-chip ${x.kategori}" href="#/i/${id}" title="${esc(x.it.nama)}">${icon('chart')}<span>${esc(x.it.nama)}</span><b>${esc(x.teks)}</b></a>`).join('')}</div>`;
}

function kepala(c) {
  const f = penanda(c), p = progres(c), list = bacaChecklist(c.checklist), boleh = bisaKerja(c);
  return `<div class="kk-baris">
      <span class="st-pill st-${c.status}">${esc(labelStatus(c.status))}</span>
      ${f.kembali ? `<span class="badge late">${icon('back')}Dikembalikan</span>` : ''}${f.macet ? `<span class="badge warn">${icon('clock')}Macet</span>` : ''}
    </div>
    <div class="kk-meta"><span>${icon('user')}<b>${esc(namaPj(c))}</b></span>
      ${c.tgl_target ? `<span class="${f.telat ? 'late' : ''}">${icon('clock')}${esc(teksTenggat(c.tgl_target))} · ${fmtDate(c.tgl_target)}</span>` : ''}</div>
    ${chipIndikator(c)}
    ${sematanKartu(c)}${tombolArahan(c)}
    ${list.length ? `<details class="kk-cek" ${p.selesai < p.total ? 'open' : ''}><summary><span class="prog-row">Langkah <span class="prog-bar"><span style="width:${p.selesai / p.total * 100}%"></span></span><b>${p.selesai}/${p.total}</b></span></summary>
      ${list.map(x => `<button class="cek ${x.ok ? 'ok' : ''}" role="checkbox" aria-checked="${x.ok}" data-act="kartu-cek" data-id="${c.id}" data-item="${esc(x.id)}" ${boleh ? '' : 'disabled'}>${icon(x.ok ? 'check' : 'x', 'cek-ic')}<span>${esc(x.t)}</span></button>`).join('')}</details>` : ''}`;
}

function tombolAksi(c) {
  const list = aksiKartu(peranSaya(c), c);
  if (!list.length) return c.status === 'diperiksa' && peranSaya(c) === 'pj' ? '<p class="aksi-info">Menunggu diperiksa koordinator klaster.</p>' : '';
  return list.map((a, i) => `<button class="btn ${i === 0 ? 'primary' : ''} lg" data-act="kartu-status" data-id="${c.id}" data-ke="${a.ke}">${icon(a.icon)}${esc(a.label)}</button>`).join('');
}

const indukBerkas = c => ({ id: c.id, judul: c.judul, bolehDokumen: peranSaya(c) === 'admin' });

function rincian(c) {
  const baris = (l, v) => (v ? `<div class="rk-row"><small>${l}</small><span>${teks(v)}</span></div>` : '');
  const by = userById(c.dibuat_oleh), ub = userById(c.diubah_oleh);
  const n = buktiOf(c.id).length;
  return `<div class="wrap info">
    <section class="card"><p class="muted small">Klaster ${klasterKartu(c)} · ${esc(labelStatus(c.status))}</p><h2 class="judul">${esc(c.judul)}</h2>
      ${baris('Penanggung jawab', namaPj(c))}${baris('Mulai', c.tgl_mulai && fmtDate(c.tgl_mulai, true))}${baris('Tenggat', c.tgl_target && fmtDate(c.tgl_target, true))}
      ${baris('Keterangan', c.tujuan)}${baris('Bukti terlampir', n ? `${n} berkas` : '')}
      ${indikatorKartu(c).length ? `<div class="rk-row"><small>Indikator PKP yang didukung</small>${chipIndikator(c)}</div>` : ''}
      ${peranSaya(c) === 'admin' ? `<button class="btn primary" data-act="kartu-ubah" data-id="${c.id}">${icon('sliders')}Ubah kegiatan</button>` : ''}</section>
    ${c.jenis_upaya || c.sasaran || c.anggaran ? `<section class="card"><h3>Dari RPK</h3>
      ${baris('Jenis upaya', c.jenis_upaya)}${baris('PJ di RPK', c.pj)}${baris('Sasaran', c.sasaran)}${baris('Target', c.target)}${baris('Waktu', c.waktu)}
      ${baris('Rincian anggaran', c.rincian_anggaran)}${baris('Anggaran', c.anggaran && `Rp ${Number(c.anggaran).toLocaleString('id-ID')}`)}${baris('Sumber anggaran', c.sumber_anggaran)}
      ${baris('Indikator output', c.indikator_output)}${baris('Indikator outcome', c.indikator_outcome)}</section>` : ''}
    <p class="muted small center">Dibuat ${by ? `oleh ${esc(by.nama)} ` : ''}${fmtTime(c.dibuat)}${c.diubah ? ` · Diubah ${ub ? `oleh ${esc(ub.nama)} ` : ''}${fmtTime(c.diubah)}` : ''}</p></div>`;
}

VIEWS.k = {
  tab: 'papan',
  induk: r => { const c = cari(r); return r.sub ? `#/k/${r.id}` : c ? `#/papan/${klasterKartu(c)}` : '#/papan'; },
  bar: r => {
    const c = cari(r);
    if (!c) return `${backBtn()}${barTitle('Kegiatan')}`;
    return `${backBtn()}${boardAv(klasterKartu(c), 'sm')}<div class="ab-title"><h1 class="clamp2">${esc(c.judul)}</h1></div>
      <div class="ab-actions">${syncBtn()}${r.sub ? '' : `<a class="ab-btn" href="#/k/${c.id}/info" aria-label="Rincian kegiatan">${icon('info')}</a>`}</div>`;
  },
  mainClass: r => (r.sub ? 'info-main' : 'chat-main'),
  body: r => {
    if (!kartuSiap()) return pesanServerLama();
    const c = cari(r);
    if (!c) return `<div class="empty">${icon('archive', 'big')}<p>Kegiatan tidak ditemukan, sudah diarsipkan, atau bukan klaster Anda.</p><a class="btn" href="#/">Kembali</a></div>`;
    if (r.sub) return rincian(c);
    return `<div class="kartu-kepala" id="kepala">${kepala(c)}</div><div class="chat" id="chat">${timeline(c.id)}</div>`;
  },
  footer: r => {
    const c = cari(r);
    if (!c || r.sub) return '';
    const peran = peranSaya(c);
    return `<div class="kaki-kartu"><div class="aksi-kartu" id="aksi">${tombolAksi(c)}</div>
      ${composerHtml({ bisaFoto: peran === 'admin' || peran === 'pj' || peran === 'anggota', bisaDokumen: peran === 'admin', placeholder: 'Tulis laporan atau pesan…' })}</div>`;
  },
  mount: (r, sameRoute) => {
    const c = cari(r);
    if (!c || r.sub) return;
    VIEWS.k.sig = chatSig(c.id);
    tandaiDibuka(c.id);
    VIEWS.k.lastK = kepala(c); VIEWS.k.lastA = tombolAksi(c);
    if (!sameRoute) gulirKeBawah();
    pasangComposer({
      kirimTeks: isi => dispatch('note.add', { id: uid('n'), kartu_id: c.id, isi }),
      kirimBerkas: (files, cap) => uploadFiles(indukBerkas(kartuById(c.id) || c), files, cap),
    });
  },
  // perbarui bagian demi bagian agar teks yang sedang diketik di kotak tulis tidak hilang
  update: r => {
    const c = cari(r);
    if (!c || r.sub || !document.getElementById('chat')) { render(true); return; }
    app.querySelector('.appbar').innerHTML = VIEWS.k.bar(r);
    const kp = document.getElementById('kepala'), ak = document.getElementById('aksi');
    const k = kepala(c), a = tombolAksi(c);
    if (k !== VIEWS.k.lastK) { // checklist yang sedang dibuka/ditutup pengguna tetap begitu
      const lama = kp.querySelector('details'), buka = lama ? lama.open : null;
      kp.innerHTML = k; VIEWS.k.lastK = k;
      const d = kp.querySelector('details'); if (d && buka !== null) d.open = buka;
    }
    if (a !== VIEWS.k.lastA) { ak.innerHTML = a; VIEWS.k.lastA = a; }
    perbaruiChat(VIEWS.k, c.id);
    tandaiDibuka(c.id);
  },
};
