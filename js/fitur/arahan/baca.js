// Tanda "sudah dibuka" per ruang (kegiatan / arahan klaster), disimpan di perangkat ini saja seperti WhatsApp.
// Dipakai untuk bulatan hijau (kabar baru), arahan yang belum dijawab "Siap", dan angka di tab serta ikon aplikasi.
import { state } from '../../data/store.js';
import { nowIso } from '../../inti/format.js';
import { arahanTerakhir, hitungBaru, idArahanKlaster, sudahDibaca } from '../../inti/arahan.js';
import { buktiOf, D, klasterSaya, notesOf, peranK } from '../../ui/konteks.js';

const kunci = () => `nyali-baca-${state.me ? state.me.id : ''}`;
let cache = null, cacheKunci = '';

function muat() {
  if (cache && cacheKunci === kunci()) return cache;
  cacheKunci = kunci();
  try { cache = JSON.parse(localStorage.getItem(cacheKunci) || 'null'); } catch { cache = null; }
  // pertama kali dipakai di perangkat ini: kabar lama dianggap sudah dibaca
  if (!cache || !cache.awal) cache = { awal: nowIso(), r: {} };
  simpan();
  return cache;
}
function simpan() { try { localStorage.setItem(cacheKunci, JSON.stringify(cache)); } catch { /* penyimpanan penuh / diblokir */ } }

/** Isi ruang yang dihitung sebagai kabar: catatan (kecuali tanda dibaca) dan bukti. */
const isiRuang = id => [...notesOf(id).filter(n => n.tipe !== 'dibaca'), ...buktiOf(id)];

export const terakhirDibuka = id => { const c = muat(); return c.r[id] || c.awal; };
export const kabarBaru = id => (state.me ? hitungBaru(isiRuang(id), terakhirDibuka(id), state.me.id) : 0);

/** Tandai ruang sudah dibuka sampai kabar terbarunya. */
export function tandaiDibuka(id) {
  const c = muat();
  let t = c.r[id] || c.awal;
  for (const x of isiRuang(id)) if ((x.waktu || '') > t) t = x.waktu;
  if (t !== c.r[id]) { c.r[id] = t; simpan(); }
}

/** Arahan terbaru di ruang ini yang belum saya jawab "Siap, dimengerti" (bukan arahan saya sendiri). */
export function arahanMenunggu(ruang) {
  const a = arahanTerakhir(D().notes, ruang);
  return a && !sudahDibaca(D().notes, a, state.me.id) ? a : null;
}

/** Arahan klaster terbaru yang belum saya jawab, untuk klaster tempat saya pelaksana/koordinator (Kapus & pengamat tidak). */
export const arahanKlasterMenunggu = () => (state.me.peran === 'admin' ? [] : klasterSaya()
  .filter(k => ['admin', 'anggota'].includes(peranK(k)))
  .map(k => ({ k, a: arahanMenunggu(idArahanKlaster(k)) }))
  .filter(x => x.a));

/** Angka di tab pertama & ikon aplikasi: arahan yang belum dijawab + kegiatan saya/klaster kelolaan dengan kabar baru. */
export function jumlahLencana(kartuPantau) {
  const ar = arahanKlasterMenunggu().length;
  return ar + kartuPantau.filter(c => (c.pj_id === state.me.id && arahanMenunggu(c.id)) || kabarBaru(c.id)).length;
}
