// Pemilih data papan kerja: kartu per papan/bulan, penanda, statistik, dan tampilan kecil yang dipakai beberapa layar.
import { state } from '../../data/store.js';
import { esc, fmtDate, todayStr } from '../../inti/format.js';
import { boardRole, klasterPapan } from '../../inti/izin.js';
import { bulanKartu, kolomStatus, labelStatus, macet, peranKartu, progres, terlambat } from '../../inti/kartu.js';
import { icon } from '../../ui/ikon.js';
import { avatar, boardAv, buktiOf, D, notesOf, ui, userById } from '../../ui/konteks.js';
import { arahanMenunggu, kabarBaru } from '../arahan/baca.js';

export const hariIni = () => todayStr();
export const bulanUi = () => `${ui.tahun}-${String(ui.bulan).padStart(2, '0')}`;
export const semuaKartu = () => (D().cards || []).filter(c => c.arsip !== 'ya');
export const kartuPapan = bid => semuaKartu().filter(c => c.board_id === bid);
export const kartuBulan = (bid, bln = bulanUi()) => kartuPapan(bid).filter(c => bulanKartu(c) === bln);
export const peranSaya = c => peranKartu(state.me, c, D().members);
export const klasterKartu = c => { const b = D().boards.find(x => x.id === c.board_id); return b ? klasterPapan(b) : 0; };

/** Papan yang bisa dilihat, urut klaster. */
export const papanSaya = () => D().boards.filter(b => b.arsip !== 'ya' && boardRole(state.me, b.id, D().members)).sort((a, z) => klasterPapan(a) - klasterPapan(z));
export const papanKelola = () => papanSaya().filter(b => boardRole(state.me, b.id, D().members) === 'admin');
export const papanDariKlaster = k => papanSaya().find(b => klasterPapan(b) === Number(k));

/** Waktu kabar terakhir sebuah kartu (perubahan, catatan, atau bukti). */
export function kabarTerakhir(c) {
  let t = c.diubah || c.dibuat || '';
  for (const x of notesOf(c.id)) if ((x.waktu || '') > t) t = x.waktu;
  for (const x of buktiOf(c.id)) if ((x.waktu || '') > t) t = x.waktu;
  return t;
}
export const penanda = c => ({ telat: terlambat(c, hariIni()), macet: macet(c, kabarTerakhir(c)), kembali: c.kembali === 'ya' && c.status === 'berjalan' });

/** Ringkasan satu papan untuk satu bulan. */
export function statPapan(bid, bln = bulanUi()) {
  const list = kartuBulan(bid, bln);
  const s = { total: list.length, belum: 0, berjalan: 0, diperiksa: 0, selesai: 0, telat: 0, macet: 0, tanpaPj: 0 };
  for (const c of list) {
    s[kolomStatus(c.status)]++;
    const f = penanda(c);
    if (f.telat) s.telat++;
    if (f.macet) s.macet++;
    if (!c.pj_id) s.tanpaPj++;
  }
  return s;
}

/** "Hari ini", "Besok", "3 hari lagi", "Lewat 2 hari", atau tanggal. */
export function teksTenggat(tgl) {
  if (!tgl) return '';
  const n = Math.round((Date.parse(tgl) - Date.parse(hariIni())) / 864e5);
  if (n === 0) return 'Hari ini';
  if (n === 1) return 'Besok';
  if (n > 1 && n <= 7) return `${n} hari lagi`;
  if (n < 0 && n >= -30) return `Lewat ${-n} hari`;
  return fmtDate(tgl);
}

export const namaPj = c => { const u = userById(c.pj_id); return u ? u.nama : 'Belum ada PJ'; };

/** Lencana penanda (dipakai di daftar & papan). */
export function lencana(c) {
  const f = penanda(c), p = progres(c);
  return [
    f.telat ? `<span class="badge late">${icon('alert')}Terlambat</span>` : '',
    f.kembali ? `<span class="badge late">${icon('back')}Dikembalikan</span>` : '',
    f.macet ? `<span class="badge warn">${icon('clock')}Macet</span>` : '',
    p.total ? `<span class="badge ${p.selesai === p.total ? 'done' : ''}">${icon('check')}${p.selesai}/${p.total}</span>` : '',
  ].join('');
}

/** Satu baris kartu bergaya daftar chat WhatsApp. */
export function barisKartu(c) {
  const f = penanda(c), k = klasterKartu(c), l = lencana(c);
  // kartu milik sendiri bergambar nomor klaster; kartu orang lain bergambar inisial penanggung jawabnya
  const gambar = c.pj_id && c.pj_id !== state.me.id ? avatar(c.pj_id) : boardAv(k);
  const n = kabarBaru(c.id), ar = c.pj_id === state.me.id && arahanMenunggu(c.id);
  const bulat = ar ? `<span class="bulat" title="Arahan baru">${icon('pin')}</span>` : n ? `<span class="bulat" title="${n} kabar baru">${n > 99 ? '99+' : n}</span>` : '';
  return `<a class="li kli" href="#/k/${c.id}" data-p="kl-${c.id}">${gambar}<span class="li-body">
    <span class="li-row"><b class="li-title">${esc(c.judul)}</b><span class="li-time ${f.telat ? 'late strong-late' : ''}">${esc(teksTenggat(c.tgl_target))}</span></span>
    <span class="li-row"><span class="li-sub"><span class="kl">K${k}</span> · ${esc(namaPj(c))} · ${esc(labelStatus(c.status))}</span>${bulat}</span>
    ${l ? `<span class="li-badges kli-badges">${l}</span>` : ''}</span></a>`;
}
