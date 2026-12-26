// Siapa boleh apa: peran global × peran per klaster (papan). Tanpa DOM.

export const ROLE_LABEL = { admin: 'Admin', anggota: 'Anggota', pengamat: 'Pengamat' };

export const BOARD_COLORS = ['#00753B', '#db2777', '#0e7490', '#ea580c', '#7c3aed', '#2563eb', '#ca8a04', '#475569'];
/* ---------- Izin (meniru peran Trello) ---------- */

// Peran efektif pengguna pada sebuah papan.
export function boardRole(me, boardId, members) {
  if (!me) return null;
  if (me.peran === 'admin') return 'admin';
  const m = members.find(x => x.board_id === boardId && x.user_id === me.id);
  if (!m) return null;
  if (me.peran === 'pengamat') return 'pengamat';
  return m.peran;
}
export const canManageBoard = (me, b, members) => boardRole(me, b, members) === 'admin';

/** Nomor klaster sebuah papan: dari namanya ("Klaster 2 - ..."), cadangannya kolom urutan. Sama dengan klasterPapan_ di Code.gs. */
export function klasterPapan(b) {
  const m = /klaster\s*([1-5])(?!\d)/i.exec(b.nama || '');
  return Number(m ? m[1] : b.urutan || 0);
}
export const papanKlaster = (k, boards) => boards.find(b => b.arsip !== 'ya' && klasterPapan(b) === Number(k));
export function peranKlaster(me, k, boards, members) {
  if (me && me.peran === 'admin') return 'admin';
  const b = papanKlaster(k, boards);
  return b ? boardRole(me, b.id, members) : null;
}
/** Klaster dari id indikator 'p_2026_1_013', id verifikasi 'v_2026_t1_1.10', atau ruang arahan klaster 'a_1'. */
export const klasterDariId = id => { const m = /^p_20\d{2}_([1-5])_\d{3}$/.exec(id || '') || /^v_20\d{2}_\w{2}_([1-5])/.exec(id || '') || /^a_([1-5])$/.exec(id || ''); return m ? Number(m[1]) : null; };

// Dokumen final (PDF/Word/Excel): hanya admin klaster / admin utama yang mengunggah & menghapus.
export const isDocName = n => /\.(pdf|docx|xlsx)$/i.test(String(n || ''));
