// Impor RPK dari Excel (.xlsx) atau tempelan: satu kegiatan RPK → satu kegiatan papan kerja per bulan pelaksanaannya.
// Impor ulang aman: kegiatan yang sudah ada hanya diperbarui isian RPK-nya (status, PJ, tenggat, foto, catatan tetap).
import { dispatchMany, state, sync } from '../../data/store.js';
import { BULAN_NAMA, esc } from '../../inti/format.js';
import { klasterPapan } from '../../inti/izin.js';
import { KOLOM_RPK } from '../../inti/ops.js';
import { openDialog, toast } from '../../ui/dialog.js';
import { icon } from '../../ui/ikon.js';
import { AKSI, go } from '../../ui/kerangka.js';
import { kartuById, kartuSiap, ui } from '../../ui/konteks.js';
import { kartuPapan, papanKelola } from '../papan/pilih.js';
import { fillMerges, readXlsx } from './xlsx.js';
import { findHeader, formatRp, parseRpkRows, pickSheet, suggestKlaster } from './rpk-import.js';

const MAKS_OP = 1500;
const pad2 = n => String(n).padStart(2, '0');
export const idKartuRpk = (kode, tahun, bulan) => `k_rpk_${tahun}${pad2(bulan)}_${kode}`;
const akhirBulan = (y, m) => `${y}-${pad2(m)}-${pad2(new Date(Date.UTC(y, m, 0)).getUTCDate())}`;

/** Tabel tempelan dari Excel (dipisah tab, sel bertanda kutip boleh berisi baris baru). */
export function parseTSV(text) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch;
    } else if (ch === '"' && cell === '') q = true;
    else if (ch === '\t') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

/**
 * Rencana impor (murni, bisa diuji): daftar operasi card.impor + hitungan dibuat/diperbarui/sama.
 * items: hasil parseRpkRows; peta: kunci jenis upaya → board_id (kosong = lewati); bulan: [1..12]; cari(id) → kartu yang sudah ada.
 */
export function rencanaImpor(items, { peta, bulan, tahun, cari, urutanAwal = () => 0 }) {
  const ops = [], dilewati = new Set(), urut = {};
  let dibuat = 0, diperbarui = 0, sama = 0, papanPertama = '';
  for (const it of items) {
    const bid = peta[kunciGrup(it)];
    if (!bid) { dilewati.add(it.jenis_upaya || '(tanpa jenis upaya)'); continue; }
    const f = Object.fromEntries(KOLOM_RPK.map(k => [k, String(it[k === 'no_rpk' ? 'no' : k] ?? '')]));
    for (const m of bulan.filter(x => !it.months.length || it.months.includes(x)).sort((a, z) => a - z)) {
      const id = idKartuRpk(it.kode_rpk, tahun, m);
      const lama = cari(id);
      if (lama) {
        const beda = Object.fromEntries(Object.entries(f).filter(([k, v]) => String(lama[k] ?? '') !== v));
        if (!Object.keys(beda).length) { sama++; continue; }
        ops.push(['card.impor', { id, f: beda }]); diperbarui++;
      } else {
        urut[bid] = (urut[bid] ?? urutanAwal(bid)) + 1000;
        ops.push(['card.impor', { id, board_id: bid, periode: `${tahun}-${pad2(m)}`, tgl_target: akhirBulan(tahun, m), urutan: urut[bid], f }]);
        dibuat++; papanPertama = papanPertama || bid;
      }
    }
  }
  return { ops, dibuat, diperbarui, sama, dilewati: [...dilewati], papanPertama };
}
export const kunciGrup = it => `${it.bidang}|${it.jenis_upaya}`;

const papanUntukKlaster = (n, boards) => boards.find(b => klasterPapan(b) === Number(n));
const urutanTerbesar = bid => kartuPapan(bid).reduce((m, c) => Math.max(m, Number(c.urutan || 0)), 0);

/** Dialog impor. Hanya koordinator klaster / admin utama; jenis upaya milik klaster lain dilewati. */
export function imporDialog() {
  const boards = papanKelola();
  if (!boards.length) { toast('Impor RPK dilakukan koordinator klaster', 'error'); return; }
  if (!kartuSiap()) {
    toast(state.online === false ? 'Impor RPK perlu internet sekali untuk memeriksa versi server.' : 'Server belum diperbarui. Admin: pasang Code.gs terbaru (pkp2) lalu coba lagi.', 'error');
    sync();
    return;
  }
  const st = { wb: null, sheet: null, namaBerkas: '', res: null, peta: {}, sumber: {}, bulan: null, tahun: null };
  const dlg = openDialog(`
    <h3>${icon('upload')} Impor RPK dari Excel</h3>
    <p class="muted small">Pilih file RPK (.xlsx). Kolom dikenali dari judulnya (No, Klaster, Jenis Upaya, Kegiatan, Tujuan, Sasaran, Target,
      Penanggung Jawab, Waktu Pelaksanaan, Rincian Anggaran, dll.). Setiap kegiatan menjadi satu kartu per bulan pelaksanaan, dengan tenggat akhir bulan.</p>
    <label class="btn block file-pick">${icon('upload')}<span id="imp-fname">Pilih file Excel…</span><input type="file" id="imp-file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden></label>
    <details class="imp-paste"><summary class="muted small">atau tempel tabel dari Excel</summary>
      <textarea id="imp-tsv" rows="4" placeholder="Blok tabel RPK di Excel (boleh beserta judul kolom), salin, lalu tempel di sini…" class="mono"></textarea></details>
    <div id="imp-body"></div>
    <div class="dlg-actions"><button type="button" class="btn" data-close>Batal</button><button class="btn primary" type="submit" id="imp-go" disabled>Impor</button></div>`,
  async () => {
    const r = rencana();
    if (!r) return false;
    if (!r.ops.length) { toast(r.dilewati.length ? 'Tidak ada kegiatan untuk klaster Anda di file ini' : 'Tidak ada perubahan — semua kegiatan sudah sama dengan file', 'info'); return true; }
    if (r.ops.length > MAKS_OP) throw new Error(`Terlalu banyak (${r.ops.length}). Maksimal ${MAKS_OP} per impor — kurangi bulan.`);
    await dispatchMany(r.ops);
    toast(`${r.dibuat} kegiatan dibuat${r.diperbarui ? `, ${r.diperbarui} diperbarui` : ''}. Dikirim ke server bertahap.`, 'info');
    const b = boards.find(x => x.id === r.papanPertama);
    go(b ? `#/papan/${klasterPapan(b)}` : '#/papan');
  });
  const body = dlg.querySelector('#imp-body');

  function siapkan() {
    const res = st.res;
    st.tahun = st.tahun || res.year || ui.tahun;
    if (!st.bulan) {
      const u = new Set(); res.items.forEach(it => it.months.forEach(m => u.add(m)));
      st.bulan = u.size ? [...u] : [ui.bulan];
    }
    res.items.forEach(it => {
      const k = kunciGrup(it);
      if (st.peta[k] !== undefined) return;
      const n = it.klaster_no || suggestKlaster(it.jenis_upaya, it.bidang);
      const b = n ? papanUntukKlaster(n, boards) : boards.length === 1 ? boards[0] : null;
      st.peta[k] = b ? b.id : '';
      st.sumber[k] = n && !b ? 'lain' : it.klaster_no ? 'file' : n ? 'usulan' : '';
    });
  }
  const rencana = () => (st.res && st.res.items.length ? rencanaImpor(st.res.items, { peta: st.peta, bulan: st.bulan, tahun: st.tahun, cari: kartuById, urutanAwal: urutanTerbesar }) : null);

  function gambar() {
    const res = st.res, tombol = dlg.querySelector('#imp-go');
    if (!res) { body.innerHTML = ''; tombol.disabled = true; return; }
    if (!res.items.length) {
      body.innerHTML = `<p class="err">Tidak ada kegiatan yang terbaca${st.sheet ? ` di lembar "${esc(st.sheet.name)}"` : ''}. Pastikan ada kolom berjudul "KEGIATAN".</p>${pilihLembar()}`;
      tombol.disabled = true; return;
    }
    siapkan();
    const r = rencana();
    const grup = [];
    res.items.forEach(it => { const k = kunciGrup(it); let g = grup.find(x => x.k === k); if (!g) grup.push(g = { k, it, n: 0, total: 0 }); g.n++; g.total += Number(it.anggaran) || 0; });
    const bidang = [...new Set(res.items.map(it => it.bidang).filter(Boolean))];
    const total = res.items.reduce((a, it) => a + (Number(it.anggaran) || 0), 0);
    const adaWaktu = res.items.some(it => it.months.length);
    const W = res.warnings;
    const ketSumber = { file: 'klaster dari file', lain: 'milik klaster lain — dilewati', usulan: 'usulan' };
    body.innerHTML = `
      ${pilihLembar()}
      <div class="imp-sum"><div class="imp-sum-n">${res.items.length} kegiatan · ${grup.length} jenis upaya</div>
        ${bidang.length ? `<div class="small">Bidang: ${bidang.map(esc).join(', ')}</div>` : ''}
        <div class="muted small">${esc(res.title || st.namaBerkas)}</div>
        ${total ? `<div class="small">Total rincian anggaran: <b>${formatRp(total)}</b> (setahun)</div>` : ''}</div>
      <h4>Klaster tujuan per jenis upaya</h4>
      <p class="muted small">Dari kolom Klaster bila terisi; bila kosong diusulkan otomatis — periksa dan ubah bila perlu.</p>
      <div class="imp-groups">${grup.map(g => `<div class="imp-g">
        <span class="imp-g-t"><b>${esc(g.it.no ? `${g.it.no}. ` : '')}${esc(g.it.jenis_upaya || '(tanpa jenis upaya)')}</b>
          <span class="muted small">${esc(g.it.bidang || '')}${g.it.bidang ? ' · ' : ''}${g.n} kegiatan${g.total ? ` · ${formatRp(g.total)}` : ''}${st.sumber[g.k] ? ` · <i>${ketSumber[st.sumber[g.k]]}</i>` : ''}</span></span>
        <select data-map="${esc(g.k)}" aria-label="Klaster untuk ${esc(g.it.jenis_upaya)}"><option value="">— lewati (tidak diimpor) —</option>${boards.map(b => `<option value="${b.id}" ${st.peta[g.k] === b.id ? 'selected' : ''}>${esc(b.nama)}</option>`).join('')}</select></div>`).join('')}</div>
      <h4>Bulan</h4>
      <p class="muted small">${adaWaktu ? 'Dicentang sesuai kolom Waktu Pelaksanaan.' : 'File tidak punya kolom Waktu Pelaksanaan (mis. RUK) — pilih bulannya.'}</p>
      <label>Tahun <input type="number" id="imp-year" value="${st.tahun}" min="2020" max="2100" class="inline-num"></label>
      <div class="month-grid">${BULAN_NAMA.map((m, i) => `<label class="mcheck"><input type="checkbox" data-month="${i + 1}" ${st.bulan.includes(i + 1) ? 'checked' : ''}>${m.slice(0, 3)}</label>`).join('')}</div>
      ${W.length ? `<details class="imp-warn" ${W.length <= 6 ? 'open' : ''}><summary><b>Perlu diperiksa di file (${W.length})</b> <span class="muted small">— tetap diimpor apa adanya</span></summary>
        <ul>${W.map(w => `<li><b>Baris ${w.row}</b> · ${esc(w.judul)}<br><span class="small">${esc(w.text)}</span></li>`).join('')}</ul></details>` : '<p class="ok small">✓ Hitungan rincian anggaran cocok semua.</p>'}
      <p class="preview small">${r ? `Akan dibuat <b>${r.dibuat}</b> kegiatan baru${r.diperbarui ? `, <b>${r.diperbarui}</b> diperbarui` : ''}${r.sama ? `, ${r.sama} sudah sama` : ''}.${r.diperbarui ? ' Yang sudah ada hanya diperbarui isian RPK-nya; status, PJ, tenggat, foto, dan catatan tidak berubah.' : ''}` : ''}
        ${r && r.dilewati.length ? `<br><span class="muted">Dilewati: ${r.dilewati.map(esc).join('; ')}</span>` : ''}</p>`;
    tombol.disabled = !r || !r.ops.length;
  }

  function pilihLembar() {
    if (!st.wb || st.wb.sheets.length < 2) return '';
    return `<label>Lembar<select id="imp-sheet">${st.wb.sheets.map((sh, i) => `<option value="${i}" ${sh === st.sheet ? 'selected' : ''}>${esc(sh.name)}${findHeader(sh.rows) ? '' : ' (tanpa tabel)'}</option>`).join('')}</select></label>`;
  }
  function pakaiLembar(sh) {
    Object.assign(st, { sheet: sh, bulan: null, tahun: null, peta: {}, sumber: {} });
    st.res = sh ? parseRpkRows(sh.rows, fillMerges(sh), { sheetName: sh.name }) : { items: [], warnings: [] };
    gambar();
  }

  dlg.querySelector('#imp-file').addEventListener('change', async e => {
    const f = e.target.files[0];
    if (!f) return;
    st.namaBerkas = f.name;
    dlg.querySelector('#imp-fname').textContent = f.name;
    body.innerHTML = '<p class="muted small">Membaca file…</p>';
    try {
      if (!/\.xlsx$/i.test(f.name)) throw new Error('Format harus .xlsx. Untuk file .xls lama: buka di Excel → Simpan Sebagai → Buku Kerja Excel (.xlsx).');
      if (f.size > 15 * 1024 * 1024) throw new Error('File terlalu besar (maks 15 MB)');
      st.wb = await readXlsx(await f.arrayBuffer());
      pakaiLembar(pickSheet(st.wb.sheets) || st.wb.sheets[0]);
    } catch (err) { st.res = null; body.innerHTML = `<p class="err">${esc(err.message)}</p>`; }
  });
  dlg.querySelector('#imp-tsv').addEventListener('input', e => {
    const rows = parseTSV(e.target.value || '');
    st.wb = null; st.namaBerkas = 'Tempelan dari Excel';
    pakaiLembar(rows.length ? { name: 'Tempelan', rows, merges: [] } : null);
  });
  body.addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'imp-sheet') { pakaiLembar(st.wb.sheets[Number(t.value)]); return; }
    if (t.dataset.map !== undefined) st.peta[t.dataset.map] = t.value;
    if (t.id === 'imp-year') st.tahun = Number(t.value) || st.tahun;
    if (t.dataset.month) st.bulan = [...body.querySelectorAll('[data-month]:checked')].map(x => Number(x.dataset.month));
    gambar();
  });
}

AKSI['impor-rpk'] = () => imporDialog();
