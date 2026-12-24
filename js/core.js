// Logika bersama: status, izin, dan penerapan operasi ke data lokal.

export const STATUSES = [
  { key: 'belum', label: 'Belum Mulai', short: 'Belum', color: '#6b7280', icon: 'clock' },
  { key: 'berjalan', label: 'Sedang Berjalan', short: 'Berjalan', color: '#d97706', icon: 'play' },
  { key: 'selesai', label: 'Selesai', short: 'Selesai', color: '#009B3F', icon: 'check' },
  { key: 'tidak', label: 'Tidak Terlaksana', short: 'Tidak', color: '#dc2626', icon: 'x' },
];
export const STATUS = Object.fromEntries(STATUSES.map(s => [s.key, s]));

export const ROLE_LABEL = { admin: 'Admin', anggota: 'Anggota', pengamat: 'Pengamat' };

export const RPK_FIELDS = [
  ['tujuan', 'Tujuan Kegiatan'],
  ['sasaran', 'Sasaran'],
  ['target', 'Target'],
  ['pj', 'Penanggung Jawab (sesuai RPK)'],
  ['waktu', 'Waktu Pelaksanaan'],
  ['kebutuhan_sd', 'Kebutuhan Sumber Daya'],
  ['rincian_anggaran', 'Rincian Anggaran'],
  ['sumber_anggaran', 'Sumber Anggaran'],
  ['lintas_sektor', 'Lintas Sektor'],
  ['indikator_output', 'Indikator Kerja'],
  ['indikator_outcome', 'Indikator Kerja (kolom 2)'],
];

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
export function thisPeriod() { return todayStr().slice(0, 7); }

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
export const canView = (me, b, members) => !!boardRole(me, b, members);
export const canEdit = (me, b, members) => ['admin', 'anggota'].includes(boardRole(me, b, members));
export const canManageBoard = (me, b, members) => boardRole(me, b, members) === 'admin';
// Dokumen final (PDF/Word/Excel): hanya admin klaster / admin utama yang mengunggah & menghapus.
export const isDocName = n => /\.(pdf|docx|xlsx)$/i.test(String(n || ''));
export const fmtSize = b => { b = Number(b) || 0; return b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`; };

/* ---------- Penanda perhatian kartu ---------- */

export function cardFlags(card, buktiCount) {
  const flags = [];
  const today = todayStr();
  const due = card.status === 'tidak' ? card.tgl_target_baru : card.tgl_target;
  if (card.status !== 'selesai' && due && due < today) flags.push({ key: 'telat', label: 'Lewat tenggat' });
  if (card.status === 'tidak' && (!card.alasan || !card.rencana || !card.tgl_target_baru)) {
    flags.push({ key: 'rencana', label: 'Rencana penyelesaian belum lengkap' });
  }
  if (card.status === 'selesai' && !buktiCount) flags.push({ key: 'bukti', label: 'Belum ada bukti' });
  return flags;
}

/* ---------- Terapkan operasi ke data lokal (optimistis) ---------- */

export function applyOp(data, op, me) {
  const d = op.data || {};
  const now = nowIso();
  if (op.type === 'card.save') {
    let c = data.cards.find(x => x.id === d.id);
    if (!c) {
      c = { id: d.id, status: 'belum', progres: '0', dibuat_oleh: me.id, dibuat: now, arsip: '' };
      data.cards.push(c);
    }
    for (const [k, v] of Object.entries(d)) {
      if (k.startsWith('_') || k === 'id') continue;
      c[k] = v === null || v === undefined ? '' : String(v);
    }
    c.diubah = now; c.diubah_oleh = me.id;
    if (d._log && !data.notes.some(n => n.id === d._log.id)) {
      data.notes.push({ id: d._log.id, kartu_id: c.id, user_id: me.id, tipe: 'aktivitas', isi: d._log.isi, waktu: now });
    }
    if (c.arsip === 'ya') data.cards = data.cards.filter(x => x.id !== c.id);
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
export function fmtPeriod(p) {
  if (!p) return 'Semua bulan';
  const [y, m] = p.split('-');
  return `${BULAN[Number(m) - 1]} ${y}`;
}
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
