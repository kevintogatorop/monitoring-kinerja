// Logika bersama: izin dan penerapan operasi ke data lokal.

export const ROLE_LABEL = { admin: 'Admin', anggota: 'Anggota', pengamat: 'Pengamat' };

export const BOARD_COLORS = ['#00753B', '#db2777', '#0e7490', '#ea580c', '#7c3aed', '#2563eb', '#ca8a04', '#475569'];

export function uid(prefix) {
  const r = crypto.getRandomValues(new Uint32Array(2));
  return `${prefix}_${Date.now().toString(36)}${r[0].toString(36)}${r[1].toString(36).slice(0, 3)}`;
}

export function nowIso() { return new Date().toISOString(); }

export function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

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
/** Klaster dari id indikator 'p_2026_1_013' atau id verifikasi 'v_2026_t1_1.10'. */
export const klasterDariId = id => { const m = /^p_20\d{2}_([1-5])_\d{3}$/.exec(id || '') || /^v_20\d{2}_\w{2}_([1-5])/.exec(id || ''); return m ? Number(m[1]) : null; };

// Dokumen final (PDF/Word/Excel): hanya admin klaster / admin utama yang mengunggah & menghapus.
export const isDocName = n => /\.(pdf|docx|xlsx)$/i.test(String(n || ''));
export const fmtSize = b => { b = Number(b) || 0; return b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`; };

/* ---------- Terapkan operasi ke data lokal (optimistis) ---------- */

export function applyOp(data, op, me) {
  const d = op.data || {};
  const now = nowIso();
  const simpan = list => {
    let row = list.find(x => x.id === d.id);
    if (!row) list.push(row = { id: d.id });
    for (const [k, v] of Object.entries(d.f || {})) row[k] = v === null || v === undefined ? '' : String(v);
    row.diubah = now; row.diubah_oleh = me.id;
    return row;
  };
  if (op.type === 'ind.save') {
    simpan(data.indikator);
    if (d._log && !data.notes.some(n => n.id === d._log.id)) {
      data.notes.push({ id: d._log.id, kartu_id: d.id, user_id: me.id, tipe: 'aktivitas', isi: d._log.isi, waktu: now });
    }
  } else if (op.type === 'verif.save') {
    simpan(data.verifikasi).klaster = String(klasterDariId(d.id));
  } else if (op.type === 'profil.save') {
    simpan(data.profil);
  } else if (op.type === 'note.add') {
    if (!data.notes.some(n => n.id === d.id)) {
      data.notes.push({ id: d.id, kartu_id: d.kartu_id, user_id: me.id, tipe: 'komentar', isi: d.isi, waktu: now });
    }
  } else if (op.type === 'bukti.add') {
    if (!data.bukti.some(b => b.id === d.id)) {
      data.bukti.push({ id: d.id, kartu_id: d.kartu_id, user_id: me.id, nama: d.nama, keterangan: d.keterangan || '',
        waktu: now, file_id: '', thumb_id: '', _pending: true, ukuran: String(d.ukuran || '') });
    }
  } else if (op.type === 'bukti.del') {
    data.bukti = data.bukti.filter(b => b.id !== d.id);
  }
  return data;
}

/* ---------- Format ---------- */

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
export function fmtDate(s, long) {
  if (!s) return '';
  const [y, m, d] = s.slice(0, 10).split('-').map(Number);
  return long ? `${d} ${BULAN[m - 1]} ${y}` : `${d} ${BLN[m - 1]}`;
}
export function fmtTime(iso) {
  if (!iso) return '';
  const t = new Date(iso);
  const diff = (Date.now() - t.getTime()) / 1000;
  if (diff < 60) return 'baru saja';
  if (diff < 3600) return `${Math.floor(diff / 60)} menit lalu`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} jam lalu`;
  return `${t.getDate()} ${BLN[t.getMonth()]} ${t.getFullYear()} ${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`;
}
export const BULAN_NAMA = BULAN;

export function initials(name) {
  return (name || '?').replace(/^(dr|drg|ns|bd|apt)\.?\s+/i, '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
}
export function avatarColor(id) {
  let h = 0;
  for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return `hsl(${h % 360} 55% 45%)`;
}

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
