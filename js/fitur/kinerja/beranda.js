// Beranda (sementara): lima klaster dengan kemajuan pengisian PKP.
import { fmtNilai, idIndikator } from './hitung.js';
import { adaBulan, barisOf, H, indikatorK, nilaiKlaster } from './pkp.js';
import { BULAN_NAMA, esc } from '../../inti/format.js';
import { icon } from '../../ui/ikon.js';
import { barTitle, periodChip, syncBtn, tambal, VIEWS } from '../../ui/kerangka.js';
import { boardAv, klasterSaya, lengkap, papanK, ui } from '../../ui/konteks.js';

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

VIEWS.kinerja = {
  bar: () => `${barTitle('Kinerja', 'Penilaian Kinerja Puskesmas (PKP)')}<div class="ab-actions">${periodChip()}${syncBtn()}</div>`,
  body: () => {
    const ks = klasterSaya();
    const t = tenggatLaporan();
    if (!ks.length) return `<div class="empty">${icon('board', 'big')}<p>Anda belum menjadi anggota klaster mana pun. Hubungi admin.</p></div>`;
    return `<div class="wrap">
      ${lengkap() ? `<a class="card duo" href="#/rekap" data-p="duo">
        <span><small>Cakupan Manajemen</small><b>${fmtNilai(1, H().manajemen[6])}</b><small class="muted">dari 10 · target &gt; 8,4</small></span>
        <span><small>Cakupan Pelayanan</small><b>${fmtNilai(2, H().pelayanan[6])}</b><small class="muted">target &gt; 90%</small></span></a>` : ''}
      <div class="pintas" data-p="pintas"><a class="btn" href="#/rekap">${icon('chart')}Rekapitulasi</a><a class="btn" href="#/verifikasi">${icon('check')}Verifikasi</a><a class="btn" href="#/petunjuk">${icon('info')}Petunjuk</a></div>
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
  update: r => tambal(VIEWS.kinerja, r),
};
