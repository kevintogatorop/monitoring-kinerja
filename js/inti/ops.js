// applyOp: satu-satunya cara data lokal berubah (optimistis, sebelum dikirim ke server).
import { nowIso } from './format.js';
import { klasterDariId } from './izin.js';
import { bacaChecklist, tulisChecklist, gantiStatus } from './kartu.js';

// Kolom kartu yang boleh diubah lewat card.save (sama dengan CARD_FIELDS_ di Code.gs).
export const KOLOM_KARTU = ['judul', 'tujuan', 'pj_id', 'tgl_mulai', 'tgl_target', 'checklist', 'urutan', 'arsip', 'indikator'];
// Isian RPK yang diperbarui oleh card.impor (sama dengan RPK_FIELDS_ di Code.gs). Status, PJ, tenggat, dll. tidak disentuh.
export const KOLOM_RPK = ['jenis_upaya', 'judul', 'tujuan', 'sasaran', 'target', 'pj', 'waktu', 'kebutuhan_sd', 'rincian_anggaran',
  'sumber_anggaran', 'lintas_sektor', 'indikator_output', 'indikator_outcome', 'bidang', 'no_rpk', 'anggaran', 'kode_rpk'];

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
  const catat = () => {
    if (d._log && !data.notes.some(n => n.id === d._log.id)) {
      data.notes.push({ id: d._log.id, kartu_id: d.id, user_id: me.id, tipe: 'aktivitas', isi: d._log.isi, waktu: now });
    }
  };
  const kartu = () => (data.cards || (data.cards = [])).find(x => x.id === d.id);
  const tandai = c => { c.diubah = now; c.diubah_oleh = me.id; };
  if (op.type === 'ind.save') {
    simpan(data.indikator);
    catat();
  } else if (op.type === 'card.save') {
    let c = kartu();
    if (!c) data.cards.push(c = { id: d.id, board_id: d.board_id, status: 'belum', dibuat: now, dibuat_oleh: me.id });
    for (const k of KOLOM_KARTU) if (d.f && d.f[k] !== undefined) c[k] = d.f[k] === null ? '' : String(d.f[k]);
    if (c.tgl_target) c.periode = c.tgl_target.slice(0, 7);
    tandai(c);
    if (c.arsip === 'ya') data.cards = data.cards.filter(x => x.id !== c.id);
    catat();
  } else if (op.type === 'card.impor') {
    let c = kartu();
    if (!c) data.cards.push(c = { id: d.id, board_id: d.board_id, status: 'belum', periode: d.periode, tgl_target: d.tgl_target || '', urutan: String(d.urutan || ''), dibuat: now, dibuat_oleh: me.id });
    for (const k of KOLOM_RPK) if (d.f && d.f[k] !== undefined) c[k] = String(d.f[k] ?? '');
    tandai(c);
  } else if (op.type === 'card.status') {
    const c = kartu();
    if (c) { gantiStatus(c, d.ke); if (d.urutan !== undefined) c.urutan = String(d.urutan); tandai(c); catat(); }
  } else if (op.type === 'card.cek') {
    const c = kartu();
    if (c) {
      const list = bacaChecklist(c.checklist);
      const item = list.find(x => x.id === d.item);
      if (item) { item.ok = !!d.ok; c.checklist = tulisChecklist(list); tandai(c); catat(); }
    }
  } else if (op.type === 'verif.save') {
    simpan(data.verifikasi).klaster = String(klasterDariId(d.id));
  } else if (op.type === 'profil.save') {
    simpan(data.profil);
  } else if (op.type === 'note.add') {
    if (!data.notes.some(n => n.id === d.id)) {
      data.notes.push({ id: d.id, kartu_id: d.kartu_id, user_id: me.id, tipe: d.tipe || 'komentar', isi: d.isi, waktu: now });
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
