// Dialog buat / ubah kegiatan. Isian wajib hanya 3: judul, penanggung jawab, tenggat. Sisanya di "Isian tambahan".
import { dispatch } from '../../data/store.js';
import { esc, uid } from '../../inti/format.js';
import { klasterPapan } from '../../inti/izin.js';
import { bacaChecklist, indikatorKartu, MAKS_INDIKATOR, tulisChecklist } from '../../inti/kartu.js';
import { idIndikator } from '../kinerja/hitung.js';
import { indikatorK } from '../kinerja/pkp.js';
import { closeDialog, openDialog, toast } from '../../ui/dialog.js';
import { AKSI, go } from '../../ui/kerangka.js';
import { D, kartuById, membersOf, ui, userById } from '../../ui/konteks.js';
import { papanKelola } from './pilih.js';

/** Calon penanggung jawab: anggota & koordinator papan (bukan pengamat). */
const calonPj = bid => membersOf(bid).filter(m => m.peran !== 'pengamat').map(m => userById(m.user_id))
  .filter(u => u && u.aktif === 'ya' && u.peran !== 'pengamat').sort((a, z) => a.nama.localeCompare(z.nama));

const opsiPj = (bid, pilih) => `<option value="">— pilih —</option>${calonPj(bid).map(u => `<option value="${u.id}" ${u.id === pilih ? 'selected' : ''}>${esc(u.nama)}${u.jabatan ? ` · ${esc(u.jabatan)}` : ''}</option>`).join('')}`;

const klasterDari = bid => klasterPapan(D().boards.find(b => b.id === bid) || {});

/** Pilihan indikator PKP klaster papan ini (tahun = tahun tenggat). Yang sudah dipilih dari klaster lain tetap disimpan. */
function opsiIndikator(bid, tahun, pilih) {
  const k = klasterDari(bid);
  return indikatorK(k).map(it => { const id = idIndikator(tahun, it); return `<label class="ind-opsi" data-teks="${esc(`${it.no} ${it.nama}`.toLowerCase())}"><input type="checkbox" name="ind" value="${id}" ${pilih.includes(id) ? 'checked' : ''}><span>${it.no ? `${esc(it.no)}. ` : ''}${esc(it.nama)}</span></label>`; }).join('')
    || '<p class="muted small">Klaster ini belum punya indikator PKP.</p>';
}

/**
 * Buka dialog kegiatan. c = kartu yang diubah, atau null untuk kegiatan baru di papan `bid`.
 * awal (kegiatan baru): { judul, indikator } — dipakai tombol "Buat kegiatan" di halaman indikator.
 */
export function kartuDialog(c, bid, awal = {}) {
  const baru = !c;
  const boards = papanKelola();
  bid = c ? c.board_id : bid || (boards[0] || {}).id;
  if (!bid) { toast('Anda belum menjadi koordinator klaster mana pun', 'error'); return; }
  c = c || { judul: awal.judul || '', pj_id: '', tgl_target: '', tgl_mulai: '', tujuan: '', checklist: '', indikator: awal.indikator || '' };
  const langkah = bacaChecklist(c.checklist);
  const indLama = indikatorKartu(c);
  const tahun = (c.tgl_target || '').slice(0, 4) || String(ui.tahun);
  const dlg = openDialog(`<h3>${baru ? 'Kegiatan baru' : 'Ubah kegiatan'}</h3>
    ${baru && boards.length > 1 ? `<label>Klaster<select name="board_id">${boards.map(b => `<option value="${b.id}" ${b.id === bid ? 'selected' : ''}>Klaster ${klasterPapan(b)} · ${esc(b.nama.replace(/^klaster\s*\d\s*-?\s*/i, ''))}</option>`).join('')}</select></label>` : ''}
    <label>Judul kegiatan *<input name="judul" required maxlength="200" value="${esc(c.judul)}" placeholder="Contoh: Kelas ibu hamil Desa Sukamaju"></label>
    <label>Penanggung jawab *<select name="pj_id" required>${opsiPj(bid, c.pj_id)}</select></label>
    <label>Tenggat *<input name="tgl_target" type="date" required value="${esc(c.tgl_target)}"></label>
    <details ${baru && !awal.indikator ? '' : 'open'}><summary class="link-like">Isian tambahan (boleh dikosongkan)</summary>
      <label>Tanggal mulai<input name="tgl_mulai" type="date" value="${esc(c.tgl_mulai)}"></label>
      <label>Keterangan<textarea name="tujuan" rows="2" maxlength="2000">${esc(c.tujuan)}</textarea></label>
      <label>Langkah-langkah (satu per baris, jadi checklist)<textarea name="langkah" rows="4" maxlength="3000" placeholder="Undangan kader&#10;Pelaksanaan&#10;Daftar hadir dan foto">${esc(langkah.map(x => x.t).join('\n'))}</textarea></label>
      <div class="pilih-ind"><span class="lbl">Indikator PKP yang didukung kegiatan ini (maks ${MAKS_INDIKATOR})</span>
        <input type="search" id="cari-ind" placeholder="Cari indikator…" autocomplete="off">
        <div class="ind-pilih" id="ind-pilih">${opsiIndikator(bid, tahun, indLama)}</div></div>
    </details>
    <div class="dlg-actions">${baru ? '' : '<button type="button" class="btn danger-ghost" data-arsip>Arsipkan</button>'}<button type="button" class="btn" data-close>Batal</button><button class="btn primary" type="submit">Simpan</button></div>`,
  form => {
    const fd = Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, String(v).trim()]));
    if (fd.tgl_mulai && fd.tgl_mulai > fd.tgl_target) throw new Error('Tanggal mulai tidak boleh setelah tenggat');
    // langkah yang teksnya sama tetap mempertahankan centangnya
    const lama = new Map(langkah.map(x => [x.t, x]));
    const checklist = tulisChecklist(fd.langkah.split('\n').map(t => t.trim()).filter(Boolean).slice(0, 30)
      .map((t, i) => lama.get(t) || { id: `${Date.now().toString(36)}${i}`, t, ok: false }));
    const dipilih = new FormData(form).getAll('ind');
    const lainKlaster = indLama.filter(id => !form.querySelector(`[name=ind][value="${id}"]`));
    const indikator = [...lainKlaster, ...dipilih];
    if (indikator.length > MAKS_INDIKATOR) throw new Error(`Pilih paling banyak ${MAKS_INDIKATOR} indikator`);
    const f = { judul: fd.judul, pj_id: fd.pj_id, tgl_target: fd.tgl_target, tgl_mulai: fd.tgl_mulai, tujuan: fd.tujuan, checklist, indikator: indikator.join(',') };
    const ubah = baru ? f : Object.fromEntries(Object.entries(f).filter(([k, v]) => v !== String(c[k] ?? '')));
    if (!Object.keys(ubah).length) return;
    const id = baru ? uid('k') : c.id;
    const pj = userById(fd.pj_id);
    const isi = baru ? `membuat kegiatan untuk ${pj ? pj.nama : '-'}` : ubah.pj_id ? `mengganti penanggung jawab ke ${pj ? pj.nama : '-'}` : 'mengubah isi kegiatan';
    dispatch('card.save', { id, ...(baru ? { board_id: fd.board_id || bid } : {}), f: { ...ubah, ...(baru ? { urutan: String(Date.now()) } : {}) }, _log: { id: uid('n'), isi } });
    toast(baru ? 'Kegiatan dibuat ✓' : 'Tersimpan ✓', 'info');
    if (baru) setTimeout(() => go(`#/k/${id}`), 0);
  });
  const selPapan = dlg.querySelector('[name=board_id]');
  if (selPapan) selPapan.addEventListener('change', () => {
    dlg.querySelector('[name=pj_id]').innerHTML = opsiPj(selPapan.value, '');
    dlg.querySelector('#ind-pilih').innerHTML = opsiIndikator(selPapan.value, tahun, []);
  });
  dlg.querySelector('#cari-ind').addEventListener('input', e => {
    const q = e.target.value.trim().toLowerCase();
    dlg.querySelectorAll('.ind-opsi').forEach(el => { el.hidden = !!q && !el.dataset.teks.includes(q); });
  });
  const arsip = dlg.querySelector('[data-arsip]');
  if (arsip) arsip.addEventListener('click', () => {
    if (!confirm(`Arsipkan "${c.judul}"? Kegiatan disembunyikan dari papan; catatan dan buktinya tetap tersimpan di Google Sheet.`)) return;
    dispatch('card.save', { id: c.id, f: { arsip: 'ya' }, _log: { id: uid('n'), isi: 'mengarsipkan kegiatan' } });
    closeDialog();
    toast('Kegiatan diarsipkan', 'info');
    go(`#/papan/${klasterPapan(D().boards.find(b => b.id === c.board_id) || {})}`);
  });
}

AKSI['kartu-baru'] = a => kartuDialog(null, a.dataset.board, { indikator: a.dataset.ind || '', judul: a.dataset.judul || '' });
AKSI['kartu-ubah'] = a => { const c = kartuById(a.dataset.id); if (c) kartuDialog(c); };
