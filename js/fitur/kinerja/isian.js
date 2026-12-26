// Isian PKP: tombol nilai Klaster 1, kolom angka, dan penyimpanan (dengan catatan aktivitas).
import { dispatch } from '../../data/store.js';
import { bacaAngka, fmtAngka, fmtPersen, indikatorDari, NILAI_K1 } from './hitung.js';
import { barisOf } from './pkp.js';
import { BULAN_NAMA, esc, uid } from '../../inti/format.js';
import { toast } from '../../ui/dialog.js';
import { AKSI } from '../../ui/kerangka.js';
import { adminK, app, ui } from '../../ui/konteks.js';

export const adaTidak = it => it.s === 2 && it.r === 234; // satu-satunya indikator "Ada / Tidak"
export const judulIsian = it => `${it.nama} bulan ${BULAN_NAMA[ui.bulan - 1]}`;

export function skorBtn(id, it, ro) {
  const v = barisOf(id)[`b${ui.bulan}`];
  return `<span class="skor" role="group" aria-label="Nilai ${esc(judulIsian(it))}">${NILAI_K1.map(n => `<button id="s-${id}-${n}" class="sk n${n} ${v === String(n) ? 'on' : ''}" data-act="skor" data-id="${id}" data-v="${n}" aria-pressed="${v === String(n)}" title="${esc(it.skala[NILAI_K1.indexOf(n)])}" ${ro ? 'disabled' : ''}>${n}</button>`).join('')}</span>`;
}
export const isianAngka = (id, k, v, label, ro, cls = '') => `<input class="angka ${cls}" id="f-${id}-${k}" data-isi="${k}" data-id="${id}" inputmode="decimal" autocomplete="off" value="${esc(fmtAngka(v, 6))}" aria-label="${esc(label)}" ${ro ? 'readonly' : ''}>`;

function simpanIsian(id, k, mentah) {
  const x = indikatorDari(id);
  if (!x) return false;
  const row = barisOf(id), it = x.it;
  let v = mentah;
  if (k !== 'keterangan') {
    v = bacaAngka(mentah);
    if (v === null) { toast('Isi dengan angka, misalnya 1200 atau 2,6', 'error'); return false; }
    if (it.s === 2 && it.r === 234 && k !== 'target' && !['', '0', '1'].includes(v)) { toast('Isi 1 (ada) atau 0 (tidak)', 'error'); return false; }
    if (/^b/.test(k) && it.s === 2 && Number(v) > 999999999) { toast('Angka terlalu besar', 'error'); return false; }
    if (k === 'target' && v !== '') {
      if (Number(v) <= 0 || Number(v) > 100) { toast('Target diisi antara 0 dan 100 persen', 'error'); return false; }
      v = String(+(Number(v) / 100).toFixed(6));
      if (Number(v) === it.target) v = ''; // sama dengan file: kembali memakai target file
    }
  } else v = String(mentah).trim();
  const lama = String(row[k] ?? '');
  if (lama === v) return true;
  const nama = k === 'keterangan' ? 'keterangan' : k === 'sasaran' ? 'total sasaran' : k === 'target' ? 'target' : BULAN_NAMA[Number(k.slice(1)) - 1];
  const tampil = z => (k === 'target' ? fmtPersen(z === '' ? it.target : z, 2) : z === '' ? 'kosong' : fmtAngka(z, 6));
  dispatch('ind.save', { id, f: { [k]: v },
    _log: { id: uid('n'), isi: k === 'keterangan' ? 'mengubah keterangan' : `mengisi ${nama} ${x.tahun}: ${tampil(lama)} → ${tampil(v)}` } });
  if (/^b/.test(k) && v !== '' && it.s === 2 && !row.sasaran) toast(`Tersimpan. Cakupan masih 0% karena total sasaran belum diisi${adminK(it.klaster) ? '' : ' oleh admin klaster'}.`, 'info');
  return true;
}

AKSI.skor = a => simpanIsian(a.dataset.id, `b${ui.bulan}`, a.getAttribute('aria-pressed') === 'true' ? '' : a.dataset.v);

export function pasangIsian() {
  document.addEventListener('change', e => {
    const el = e.target;
    if (!el.dataset || !el.dataset.isi || el.readOnly) return;
    if (!simpanIsian(el.dataset.id, el.dataset.isi, el.value)) el.value = el.defaultValue;
  });
  // Enter di kolom angka: simpan dan pindah ke kolom berikutnya.
  document.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || !e.target.matches('.angka')) return;
    e.preventDefault();
    const semua = [...app.querySelectorAll('.angka:not([readonly])')];
    const next = semua[semua.indexOf(e.target) + 1];
    if (next) { next.focus(); next.select(); } else e.target.blur();
  });
}
