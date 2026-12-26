// Satu indikator: definisi, isian per bulan, cakupan, dokumen; sub-layar catatan bergaya chat.
import { dispatch } from '../../data/store.js';
import { DOC_ACCEPT, docTile, uploadFiles } from '../berkas/berkas.js';
import { chatSig, composerHtml, gulirKeBawah, pasangComposer, perbaruiChat } from '../percakapan/composer.js';
import { caraGabung, fmtAngka, fmtPersen, indikatorDari, KELOMPOK, makinRendah, NILAI_K1, PERIODE, targetDari, targetTetap } from './hitung.js';
import { adaTidak, isianAngka } from './isian.js';
import { barisOf, H } from './pkp.js';
import { timeline } from '../percakapan/timeline.js';
import { BLN, BULAN_NAMA, esc, fmtSize, fmtTime, uid } from '../../inti/format.js';
import { isDocName, klasterDariId } from '../../inti/izin.js';
import { indikatorKartu, urutkan } from '../../inti/kartu.js';
import { barisKartu, hariIni, papanDariKlaster, semuaKartu } from '../papan/pilih.js';
import { icon } from '../../ui/ikon.js';
import { backBtn, barTitle, periodChip, render, syncBtn, tahunChip, tambal, VIEWS } from '../../ui/kerangka.js';
import { adminK, app, boardAv, bolehIsi, buktiOf, kartuSiap, notesOf, peranK, serverSiap, teks, ui, userById, wide } from '../../ui/konteks.js';

function isiK1(id, it, ro) {
  const row = barisOf(id), v = row[`b${ui.bulan}`];
  return `<section class="card" data-p="isi"><h3>Nilai ${BULAN_NAMA[ui.bulan - 1]} ${ui.tahun}</h3>
    <div class="bln-row">${BLN.map((b, i) => `<button class="bln ${ui.bulan === i + 1 ? 'on' : ''}" id="bln-${i + 1}" data-act="bulan" data-b="${i + 1}"><small>${b}</small><b>${esc(row[`b${i + 1}`] ?? '') || '–'}</b></button>`).join('')}</div>
    <div class="skala">${NILAI_K1.map((n, i) => `<button class="skl n${n} ${v === String(n) ? 'on' : ''}" id="skl-${n}" data-act="skor" data-id="${id}" data-v="${n}" aria-pressed="${v === String(n)}" ${ro ? 'disabled' : ''}><b>${n}</b><span>${teks(it.skala[i])}</span></button>`).join('')}</div>
    ${ro ? '' : '<p class="muted small">Ketuk nilai yang sama sekali lagi untuk mengosongkan.</p>'}
    <p class="small">Nilai tahunan: <b>${fmtAngka(H().ind.get(id).total)}</b> <span class="muted">(isian terakhir)</span></p></section>`;
}

function isiK2(id, it, ro) {
  const row = barisOf(id), h = H().ind.get(id), adm = adminK(it.klaster);
  const tetap = targetTetap(it), rendah = makinRendah(it), cara = caraGabung(it);
  const tFile = it.targetTeks || fmtPersen(it.target, 2);
  const T = targetDari(it, row);
  return `<section class="card" data-p="sas"><h3>Sasaran dan target ${ui.tahun}</h3>
      <div class="two"><label>Total sasaran${it.satuan ? ` (${esc(it.satuan)})` : ''}${isianAngka(id, 'sasaran', row.sasaran, 'Total sasaran', !adm)}</label>
      <label>Target${tetap ? `<input readonly value="${esc(tFile)}">` : `<span class="akhiran">${isianAngka(id, 'target', T === null ? '' : +(T * 100).toFixed(6), 'Target persen', !adm)}<i>%</i></span>`}</label></div>
      ${it.tier ? '' : `<p class="small">${rendah ? 'Batas' : 'Target sasaran'}: <b>${fmtAngka(h.J)}</b>${row.target && !tetap && Number(row.target) !== it.target ? ` <span class="muted">(target file: ${tFile})</span>` : ''}</p>`}
      ${rendah ? '<p class="small">Makin rendah hasilnya, makin baik nilainya.</p>' : ''}
      ${adm ? '' : '<p class="muted small">Sasaran dan target diisi admin klaster.</p>'}</section>
    <section class="card"><h3>Pencapaian per bulan ${ui.tahun}</h3>
      ${adaTidak(it) ? '<p class="small">Isi <b>1</b> bila ada, <b>0</b> bila tidak. Total sasaran juga diisi 1.</p>' : ''}
      <div class="bln-grid">${BLN.map((b, i) => `<label data-p="b${i + 1}" class="${ui.bulan === i + 1 ? 'kini' : ''}">${b}${isianAngka(id, `b${i + 1}`, row[`b${i + 1}`], `Pencapaian ${BULAN_NAMA[i]}`, ro)}</label>`).join('')}</div>
      <p class="small" data-p="tot">Total: <b>${fmtAngka(h.total)}</b>${cara === 'last' ? ' <span class="muted">(isian terakhir)</span>' : cara === 'avg' ? ' <span class="muted">(rata-rata bulan terisi)</span>' : ''}</p></section>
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
    ${kegiatanTerkait(id, it)}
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

/** Kegiatan papan kerja yang mendukung indikator ini (Tahap 4), dan tombol membuat kegiatan baru untuk koordinator. */
function kegiatanTerkait(id, it) {
  if (!kartuSiap()) return '';
  const list = urutkan(semuaKartu().filter(c => indikatorKartu(c).includes(id)), hariIni());
  const b = papanDariKlaster(it.klaster);
  const bisa = b && adminK(it.klaster);
  return `<section class="card" data-p="keg"><h3>Kegiatan yang mendukung indikator ini</h3>
    ${list.length ? `<div class="list flat">${list.map(barisKartu).join('')}</div>` : '<p class="muted small">Belum ada kegiatan. Nilai indikator sulit naik tanpa kegiatan yang dikerjakan.</p>'}
    ${bisa ? `<button class="btn" data-act="kartu-baru" data-board="${b.id}" data-ind="${id}" data-judul="${esc(it.nama)}">${icon('plus')}Buat kegiatan untuk indikator ini</button>` : ''}</section>`;
}

const indukBerkas = (id, it) => ({ id, judul: it.nama, bolehDokumen: adminK(it.klaster) });
const cariInd = r => { const x = indikatorDari(r.id); return x && peranK(x.it.klaster) ? x.it : null; };

VIEWS.i = {
  tab: 'kinerja',
  induk: r => (r.sub ? `#/i/${r.id}` : `#/klaster/${klasterDariId(r.id) || 1}`),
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
    return composerHtml({ bisaFoto: bolehIsi(it.klaster), bisaDokumen: adminK(it.klaster) });
  },
  mount: (r, sameRoute) => {
    const it = cariInd(r);
    if (!it) return;
    if (!r.sub) {
      const idoc = document.getElementById('info-doc');
      if (idoc) idoc.addEventListener('change', () => { const fs = [...idoc.files]; idoc.value = ''; if (fs.length) uploadFiles(indukBerkas(r.id, it), fs, 'Dokumen bukti'); });
      return;
    }
    VIEWS.i.sig = chatSig(r.id);
    if (!sameRoute) gulirKeBawah();
    pasangComposer({
      kirimTeks: isi => dispatch('note.add', { id: uid('n'), kartu_id: r.id, isi }),
      kirimBerkas: (files, cap) => uploadFiles(indukBerkas(r.id, it), files, cap),
    });
  },
  update: r => {
    const it = cariInd(r);
    if (!it || (r.sub && !!document.getElementById('composer') !== serverSiap())) { render(true); return; }
    if (!r.sub) { // foto pertama menambah satu bagian baru: gambar ulang penuh
      if (!!app.querySelector('[data-p="foto"]') !== buktiOf(r.id).some(b => !isDocName(b.nama))) render(true); else tambal(VIEWS.i, r);
      return;
    }
    app.querySelector('.appbar').innerHTML = VIEWS.i.bar(r);
    perbaruiChat(VIEWS.i, r.id);
  },
};
