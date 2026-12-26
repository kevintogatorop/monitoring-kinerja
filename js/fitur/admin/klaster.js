// Kelola klaster: nama, warna, anggota dan perannya.
import { adminCall } from '../../data/store.js';
import { esc } from '../../inti/format.js';
import { BOARD_COLORS, klasterPapan, ROLE_LABEL } from '../../inti/izin.js';
import { closeDialog, openDialog, toast } from '../../ui/dialog.js';
import { AKSI } from '../../ui/kerangka.js';
import { avatar, boardById, D, membersOf, userById } from '../../ui/konteks.js';

function boardDialog(b) {
  const mems = membersOf(b.id);
  const nonMembers = D().users.filter(u => u.aktif === 'ya' && u.peran !== 'admin' && !mems.some(m => m.user_id === u.id));
  const dlg = openDialog(`
    <h3>Kelola klaster ${klasterPapan(b)}</h3>
    <label>Nama klaster *<input name="nama" required value="${esc(b.nama)}"></label>
    <label>Deskripsi<input name="deskripsi" value="${esc(b.deskripsi)}"></label>
    <div class="colors">${BOARD_COLORS.map(c => `<label class="swatch" style="--c:${c}"><input type="radio" name="warna" value="${c}" ${b.warna === c ? 'checked' : ''}></label>`).join('')}</div>
        <h4>Anggota klaster</h4>
    <p class="muted small">Admin otomatis bisa mengakses semua klaster.</p>
    <div class="mem-list">${mems.map(m => { const u = userById(m.user_id) || { nama: '?' }; return `<div class="mem-row">${avatar(m.user_id, 'sm')}<span>${esc(u.nama)}<br><span class="muted small">${esc(u.jabatan || '')}</span></span>
      <select data-mem="${m.user_id}" aria-label="Peran ${esc(u.nama)}">${['admin', 'anggota', 'pengamat'].map(r => `<option value="${r}" ${m.peran === r ? 'selected' : ''}>${ROLE_LABEL[r]}</option>`).join('')}<option value="">— Keluarkan —</option></select></div>`; }).join('') || '<p class="muted small">Belum ada anggota.</p>'}</div>
    ${nonMembers.length ? `<div class="add-mem"><select id="new-mem" aria-label="Pilih pengguna"><option value="">+ Tambah anggota…</option>${nonMembers.map(u => `<option value="${u.id}">${esc(u.nama)}${u.peran === 'pengamat' ? ' (pengamat)' : ''}</option>`).join('')}</select>
      <div class="row"><select id="new-mem-role" aria-label="Peran"><option value="anggota">Anggota</option><option value="admin">Admin klaster</option><option value="pengamat">Pengamat</option></select><button type="button" class="btn sm" data-add-mem>Tambah</button></div></div>` : ''}
    <div class="dlg-actions"><button type="button" class="btn" data-close>Tutup</button><button class="btn primary" type="submit">Simpan</button></div>`,
  async form => {
    const fd = Object.fromEntries(new FormData(form));
    if (!new RegExp(`klaster\\s*${klasterPapan(b)}(?!\\d)`, 'i').test(fd.nama)) throw new Error(`Nama harus memuat "Klaster ${klasterPapan(b)}" agar indikatornya tetap terhubung.`);
    await adminCall('saveBoard', { board: { id: b.id, nama: fd.nama.trim(), deskripsi: fd.deskripsi, warna: fd.warna || b.warna } });
    toast('Klaster tersimpan', 'info');
  });
  dlg.querySelectorAll('[data-mem]').forEach(sel => sel.addEventListener('change', async () => {
    try { await adminCall('setMember', { board_id: b.id, user_id: sel.dataset.mem, peran: sel.value }); toast('Anggota diperbarui', 'info'); if (!sel.value) { closeDialog(); boardDialog(boardById(b.id)); } } catch (e) { toast(e.message, 'error'); }
  }));
  const addBtn = dlg.querySelector('[data-add-mem]');
  if (addBtn) addBtn.addEventListener('click', async () => {
    const uidv = dlg.querySelector('#new-mem').value;
    if (!uidv) return;
    try { await adminCall('setMember', { board_id: b.id, user_id: uidv, peran: dlg.querySelector('#new-mem-role').value }); closeDialog(); boardDialog(boardById(b.id)); } catch (e) { toast(e.message, 'error'); }
  });
}

AKSI['board-settings'] = a => boardDialog(boardById(a.dataset.id));
