// Kelola pengguna (admin utama).
import { adminCall, state } from '../../data/store.js';
import { esc } from '../../inti/format.js';
import { ROLE_LABEL } from '../../inti/izin.js';
import { openDialog, toast } from '../../ui/dialog.js';
import { icon } from '../../ui/ikon.js';
import { AKSI, backBtn, barTitle, VIEWS } from '../../ui/kerangka.js';
import { avatar, D, MAX_USERS, userById } from '../../ui/konteks.js';

VIEWS.pengguna = {
  tab: 'saya',
  induk: () => '#/saya',
  bar: () => `${backBtn()}${barTitle('Pengguna', `${D().users.filter(u => u.aktif === 'ya').length} dari ${MAX_USERS} aktif`)}`,
  body: () => {
    if (state.me.peran !== 'admin') return '<div class="empty"><p>Hanya admin.</p></div>';
    const users = [...D().users].sort((a, b) => (a.aktif === b.aktif ? a.nama.localeCompare(b.nama) : a.aktif === 'ya' ? -1 : 1));
    return `<div class="wrap">
      <div class="info-bar">${icon('users')}<span><b>Admin</b>: semua klaster & pengguna. <b>Anggota</b>: mengisi nilai dan pencapaian di klaster yang diikuti; <b>Admin klaster</b> juga mengisi sasaran, target, dan verifikasi. <b>Pengamat</b>: hanya melihat & menulis catatan.</span></div>
      <div class="list">${users.map(u => {
        const n = D().members.filter(m => m.user_id === u.id).length;
        return `<button class="li ${u.aktif === 'ya' ? '' : 'inactive'}" data-act="user-edit" data-uid="${u.id}">${avatar(u.id)}<span class="li-body">
          <span class="li-row"><b class="li-title">${esc(u.nama)}</b><span class="role-tag">${esc(ROLE_LABEL[u.peran])}</span></span>
          <span class="li-row"><span class="li-sub">${esc(u.jabatan || '')} · ${u.peran === 'admin' ? 'semua klaster' : `${n} klaster`}${u.aktif === 'ya' ? '' : ' · nonaktif'}</span></span></span></button>`;
      }).join('')}</div></div>`;
  },
  fab: () => (state.me.peran === 'admin' && D().users.filter(u => u.aktif === 'ya').length < MAX_USERS ? `<button class="fab" data-act="user-new" aria-label="Tambah pengguna">${icon('plus')}</button>` : ''),
  footer: () => '',
};

function userDialog(u) {
  const isNew = !u;
  u = u || { nama: '', email: '', jabatan: '', peran: 'anggota', aktif: 'ya' };
  const dlg = openDialog(`
    <h3>${isNew ? 'Tambah pengguna' : 'Ubah pengguna'}</h3>
    <label>Nama lengkap *<input name="nama" required value="${esc(u.nama)}"></label>
    <label>Email *<input name="email" type="email" required value="${esc(u.email || '')}"></label>
    <label>Jabatan<input name="jabatan" value="${esc(u.jabatan)}" placeholder="mis. Petugas Gizi"></label>
    <label>Peran<select name="peran">${['admin', 'anggota', 'pengamat'].map(r => `<option value="${r}" ${u.peran === r ? 'selected' : ''}>${ROLE_LABEL[r]}</option>`).join('')}</select></label>
    <label class="toggle"><input type="checkbox" name="aktif" ${u.aktif === 'ya' ? 'checked' : ''}> Aktif</label>
    <label>${isNew ? 'PIN awal (6 angka) *' : 'Setel ulang PIN (kosongkan bila tidak diubah)'}
      <span class="row"><input name="pin" inputmode="numeric" pattern="\\d{6}" maxlength="6" ${isNew ? 'required' : ''}><button type="button" class="btn sm" data-rand>Acak</button></span></label>
    <p class="muted small">Sampaikan email dan PIN langsung kepada pengguna. PIN bisa diganti sendiri dari menu ⋮.</p>
    <div class="dlg-actions"><button type="button" class="btn" data-close>Batal</button><button class="btn primary" type="submit">Simpan</button></div>`,
  async form => {
    const fd = Object.fromEntries(new FormData(form));
    const res = await adminCall('saveUser', { user: { id: u.id, nama: fd.nama.trim(), email: fd.email, jabatan: fd.jabatan, peran: fd.peran, aktif: fd.aktif ? 'ya' : 'tidak', pin: fd.pin } });
    toast(`Tersimpan: ${res.user.nama}${fd.pin ? ` · PIN ${fd.pin}` : ''}`, 'info');
  });
  dlg.querySelector('[data-rand]').addEventListener('click', () => { dlg.querySelector('[name=pin]').value = String(Math.floor(100000 + Math.random() * 900000)); });
}

AKSI['user-new'] = () => userDialog(null);
AKSI['user-edit'] = a => userDialog(userById(a.dataset.uid));
