// Beranda Kepala Puskesmas (#/ untuk admin utama): satu layar untuk semua klaster.
// #/pantau/<klaster>: masalah satu klaster. #/orang/<id>: kegiatan aktif satu penanggung jawab.
import { state } from '../../data/store.js';
import { esc } from '../../inti/format.js';
import { urutkan } from '../../inti/kartu.js';
import { bebanKerja } from '../../inti/pantau.js';
import { icon } from '../../ui/ikon.js';
import { backBtn, barTitle, periodChip, render, syncBtn, VIEWS } from '../../ui/kerangka.js';
import { APP_NAME, avatar, boardAv, kartuSiap, ui, userById } from '../../ui/konteks.js';
import { barisKartu, hariIni, papanDariKlaster, papanSaya, penanda, semuaKartu } from '../papan/pilih.js';
import { pesanServerLama } from '../papan/papan.js';
import { ringkasKlaster } from './ringkas.js';
import { tombolArahanKlaster } from '../arahan/arahan.js';

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const namaPendek = b => b.nama.replace(/^klaster\s*\d\s*-?\s*/i, '') || b.nama;
const daftar = (list, batas = 0) => `<div class="list">${(batas ? list.slice(0, batas) : list).map(barisKartu).join('')}</div>`;

function ubin(r) {
  const pct = r.bulan.total ? Math.round(r.bulan.selesai / r.bulan.total * 100) : 0;
  const info = [r.telat.length && `<b class="late">${r.telat.length} terlambat</b>`, r.macet.length && `${r.macet.length} macet`, r.diperiksa.length && `${r.diperiksa.length} menunggu`].filter(Boolean).join(' · ') || 'Kegiatan lancar';
  return `<a class="ubin ubin-${r.warna}" href="#/pantau/${r.k}" data-p="u${r.k}">
    <span class="ubin-atas">${boardAv(r.k, 'sm')}<b>${esc(namaPendek(r.b))}</b></span>
    <span class="ubin-pkp">${esc(r.teksPkp)}</span>
    <span class="ubin-info">${pct}% kegiatan ${BULAN[ui.bulan - 1]} selesai</span>
    <span class="ubin-info">${info}</span></a>`;
}

function barisOrang(x) {
  const u = userById(x.pj) || { nama: '?' };
  return `<a class="li" href="#/orang/${x.pj}">${avatar(x.pj)}<span class="li-body">
    <span class="li-row"><b class="li-title">${esc(u.nama)}</b>${x.telat ? `<span class="li-time late strong-late">${x.telat} terlambat</span>` : ''}</span>
    <span class="li-row"><span class="li-sub">${x.aktif} kegiatan aktif${x.macet ? ` · ${x.macet} macet` : ''}${x.diperiksa ? ` · ${x.diperiksa} menunggu diperiksa` : ''}${u.jabatan ? ` · ${esc(u.jabatan)}` : ''}</span></span></span></a>`;
}

VIEWS.beranda = {
  tab: 'beranda',
  bar: () => `<div class="ab-brand"><img src="icons/icon-192.png" alt=""><h1 class="brand">${esc(APP_NAME)}</h1></div><div class="ab-actions">${periodChip()}${syncBtn()}</div>`,
  body: () => {
    if (!kartuSiap()) return pesanServerLama();
    const ring = papanSaya().map(ringkasKlaster);
    const tunggu = urutkan(ring.flatMap(r => r.diperiksa), hariIni());
    const telat = urutkan(ring.flatMap(r => r.telat), hariIni());
    const beban = bebanKerja(semuaKartu(), penanda).slice(0, 8);
    const saya = semuaKartu().filter(c => c.pj_id === state.me.id && ['belum', 'berjalan'].includes(c.status)).length;
    const merah = ring.filter(r => r.warna === 'merah').length;
    const tanpa = ring.reduce((n, r) => n + r.tanpaKegiatan.length, 0);
    return `<div class="wrap">
      <div class="info-bar ${merah ? 'bahaya' : ''}">${icon(merah ? 'alert' : 'check')}<span>${merah ? `<b>${merah} klaster perlu perhatian.</b> Ketuk ubin merah untuk melihat masalahnya.` : 'Semua klaster berjalan tanpa masalah besar.'} Nilai PKP: ${esc(ring[0] ? ring[0].periode : '')}.</span></div>
      <div class="ubin-grid">${ring.map(ubin).join('')}</div>
      ${tanpa ? `<p class="hint left">${icon('alert')} <b>${tanpa} indikator PKP Kurang</b> belum punya kegiatan pendukung. Ketuk ubin klaster untuk melihatnya.</p>` : ''}
      <h2 class="sec">Menunggu persetujuan<span class="sec-n">${tunggu.length}</span></h2>
      ${tunggu.length ? daftar(tunggu) : '<p class="hint left">Tidak ada laporan yang menunggu. 👍</p>'}
      ${telat.length ? `<h2 class="sec">Terlambat<span class="sec-n">${telat.length}</span></h2>${daftar(telat, 5)}${telat.length > 5 ? '<p class="hint">Ketuk ubin klaster untuk melihat semuanya.</p>' : ''}` : ''}
      ${beban.length ? `<h2 class="sec">Beban kerja penanggung jawab</h2><div class="list">${beban.map(barisOrang).join('')}</div>` : ''}
      ${saya ? `<a class="btn block" href="#/tugas">${icon('list')}<span>Tugas saya sendiri (${saya})</span></a>` : ''}
      <p class="hint">Ubin merah: PKP Kurang, ≥3 kegiatan terlambat, atau ≥30% kegiatan aktif terlambat/macet. Kuning: PKP Cukup atau ada yang terlambat/macet.</p></div>`;
  },
  update: () => render(true),
};

VIEWS.pantau = {
  tab: 'beranda',
  induk: () => '#/',
  bar: r => {
    const b = papanDariKlaster(r.id);
    return `${backBtn()}${boardAv(r.id, 'sm')}${barTitle(`Klaster ${esc(r.id)}`, b ? esc(namaPendek(b)) : '')}<div class="ab-actions">${periodChip()}${syncBtn()}</div>`;
  },
  body: r => {
    if (!kartuSiap()) return pesanServerLama();
    const b = papanDariKlaster(r.id);
    if (!b) return '<div class="empty"><p>Klaster tidak ditemukan.</p><a class="btn" href="#/">Kembali</a></div>';
    const x = ringkasKlaster(b);
    const bagian = (judul, list, kosong) => `<h2 class="sec">${judul}<span class="sec-n">${list.length}</span></h2>${list.length ? daftar(list) : `<p class="hint left">${kosong}</p>`}`;
    return `<div class="wrap">
      <section class="card ubin-${x.warna} ubin-kartu"><div class="ubin-pkp">${esc(x.teksPkp)} <span class="muted small">(${esc(x.periode)})</span></div>
        <p class="small">${x.alasan.length ? esc(x.alasan.join(' · ')) : 'Tidak ada masalah.'}</p>
        <p class="small">Kegiatan ${BULAN[ui.bulan - 1]}: ${x.bulan.total} · ${x.bulan.selesai} selesai${x.bulan.tanpaPj ? ` · <span class="late">${x.bulan.tanpaPj} tanpa penanggung jawab</span>` : ''}</p>
        <div class="pintas"><a class="btn" href="#/papan/${x.k}">${icon('board')}Buka papan</a><a class="btn" href="#/klaster/${x.k}">${icon('chart')}Isian PKP</a>${tombolArahanKlaster(x.k)}</div></section>
      ${bagian('Menunggu persetujuan', x.diperiksa, 'Tidak ada.')}
      ${bagian('Terlambat', x.telat, 'Tidak ada kegiatan terlambat. 👍')}
      ${bagian('Macet (14 hari tanpa kabar)', x.macet, 'Tidak ada.')}
      <h2 class="sec">Indikator Kurang tanpa kegiatan<span class="sec-n">${x.tanpaKegiatan.length}</span></h2>
      ${x.tanpaKegiatan.length ? `<div class="list">${x.tanpaKegiatan.slice(0, 15).map(o => `<a class="li" href="#/i/${o.id}">${icon('chart')}<span class="li-body"><span class="li-row"><b class="li-title">${o.x.it.no ? `${esc(o.x.it.no)}. ` : ''}${esc(o.x.it.nama)}</b><span class="li-time late strong-late">${esc(o.x.teks)}</span></span><span class="li-row"><span class="li-sub">Buka indikator → "Buat kegiatan untuk indikator ini"</span></span></span></a>`).join('')}</div>${x.tanpaKegiatan.length > 15 ? `<p class="hint">dan ${x.tanpaKegiatan.length - 15} lainnya.</p>` : ''}` : '<p class="hint left">Semua indikator Kurang sudah punya kegiatan. 👍</p>'}
      <p class="hint">Ketuk kegiatan lalu <b>Beri arahan</b> untuk mengarahkan penanggung jawabnya. Arahan untuk seluruh klaster: tombol <b>Arahan klaster</b> di atas.</p></div>`;
  },
  update: () => render(true),
};

VIEWS.orang = {
  tab: 'beranda',
  induk: () => '#/',
  bar: r => { const u = userById(r.id); return `${backBtn()}${u ? avatar(u.id, 'sm') : ''}${barTitle(esc(u ? u.nama : 'Penanggung jawab'), esc(u ? u.jabatan || '' : ''))}<div class="ab-actions">${syncBtn()}</div>`; },
  body: r => {
    if (!kartuSiap()) return pesanServerLama();
    const list = urutkan(semuaKartu().filter(c => c.pj_id === r.id && ['belum', 'berjalan', 'diperiksa'].includes(c.status)), hariIni());
    const selesai = semuaKartu().filter(c => c.pj_id === r.id && c.status === 'selesai').length;
    return `<div class="wrap"><p class="hint left">${list.length} kegiatan aktif · ${selesai} sudah selesai</p>${list.length ? daftar(list) : '<div class="empty small-empty"><p>Tidak ada kegiatan aktif.</p></div>'}</div>`;
  },
  update: () => render(true),
};
