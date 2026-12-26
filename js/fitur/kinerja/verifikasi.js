// Lembar verifikasi per periode (diisi admin klaster).
import { dispatch } from '../../data/store.js';
import { CONTOH_VERIF, fmtNilai, PERIODE } from './hitung.js';
import { ambang, H, kopCetak, periodeChips, rekapSaya } from './pkp.js';
import { esc } from '../../inti/format.js';
import { openDialog, toast } from '../../ui/dialog.js';
import { icon } from '../../ui/ikon.js';
import { AKSI, barTitle, backBtn, syncBtn, tahunChip, tambal, VIEWS } from '../../ui/kerangka.js';
import { adminK, D, teks, ui } from '../../ui/konteks.js';

export const VF = [['analisa', 'Analisa'], ['kesimpulan', 'Kesimpulan'], ['rtl', 'Rencana Tindak Lanjut'], ['target_selesai', 'Target Penyelesaian']];
const verifId = kode => `v_${ui.tahun}_${ui.periode}_${kode}`;
export const verifRow = kode => D().verifikasi.find(v => v.id === verifId(kode)) || {};
const verifLengkap = v => VF.every(([k]) => String(v[k] || '').trim());

VIEWS.verifikasi = {
  tab: 'kinerja',
  induk: () => '#/kinerja',
  bar: () => `${backBtn()}${barTitle('Verifikasi', `Tahun ${ui.tahun}`)}<div class="ab-actions">${tahunChip()}${syncBtn()}</div>`,
  body: () => {
    const pi = PERIODE.findIndex(p => p.key === ui.periode), P = PERIODE[pi];
    const rows = rekapSaya();
    const siap = rows.filter(x => verifLengkap(verifRow(x.kode))).length;
    return `<div class="wrap lebar">${kopCetak(`Lembar Verifikasi Puskesmas — ${P.label}`)}
      ${periodeChips()}
      <p class="hint left" data-p="vn"><b>${siap} dari ${rows.length}</b> baris lengkap. Semua klaster wajib diisi oleh admin klaster.</p>
      <div class="vlist">${rows.map(x => {
        const v = verifRow(x.kode), n = H().rekap[x.i][pi], ok = verifLengkap(v);
        return `<button class="vr ${x.kode.includes('.') ? '' : 'kl'}" id="v-${x.kode}" data-act="verif" data-kode="${x.kode}" data-p="v${x.kode}">
          <span class="vr-h"><b>${esc(x.kode)} ${esc(x.nama)}</b><span class="vr-n ${ambang(x.s, n)}">${fmtNilai(x.s, n)}<small>target ${x.s === 1 ? '&gt; 8,4' : '&gt; 90%'}</small></span></span>
          ${VF.some(([k]) => v[k]) ? `<span class="vr-f">${VF.map(([k, l]) => `<span><i>${l}</i>${v[k] ? teks(v[k]) : '<em>belum diisi</em>'}</span>`).join('')}</span>` : '<span class="muted small">Belum diisi</span>'}
          ${ok || !VF.some(([k]) => v[k]) ? '' : '<span class="late small">Belum lengkap</span>'}</button>`;
      }).join('')}</div>
      <div class="rk-actions no-print"><button class="btn" data-act="print">${icon('printer')} Cetak / PDF</button><button class="btn" data-act="csv-verif">${icon('download')} Unduh (CSV)</button></div></div>`;
  },
  update: r => tambal(VIEWS.verifikasi, r),
};

function verifDialog(kode) {
  const x = rekapSaya().find(y => y.kode === kode);
  if (!x) return;
  const pi = PERIODE.findIndex(p => p.key === ui.periode), v = verifRow(kode), adm = adminK(x.k);
  const id = verifId(kode); // periode/tahun bisa berganti saat dialog terbuka
  openDialog(`<h3>${esc(kode)} ${esc(x.nama)}</h3>
    <p class="small">${PERIODE[pi].label} ${ui.tahun} · Nilai <b>${fmtNilai(x.s, H().rekap[x.i][pi])}</b> · Target <b>${x.s === 1 ? '&gt; 8,4' : '&gt; 90%'}</b></p>
    ${VF.map(([k, l]) => `<label>${l}${k === 'target_selesai' ? `<input name="${k}" value="${esc(v[k])}" placeholder="Contoh: ${esc(CONTOH_VERIF[k])}" ${adm ? '' : 'readonly'}>` : `<textarea name="${k}" rows="3" maxlength="3000" placeholder="Contoh: ${esc(CONTOH_VERIF[k])}" ${adm ? '' : 'readonly'}>${esc(v[k])}</textarea>`}</label>`).join('')}
    ${adm ? '' : '<p class="muted small">Lembar verifikasi diisi admin klaster.</p>'}
    <div class="dlg-actions"><button type="button" class="btn" data-close>${adm ? 'Batal' : 'Tutup'}</button>${adm ? '<button class="btn primary" type="submit">Simpan</button>' : ''}</div>`,
  adm ? form => {
    const f = Object.fromEntries([...new FormData(form)].map(([k, z]) => [k, z.trim()]).filter(([k, z]) => z !== String(v[k] ?? '')));
    if (Object.keys(f).length) { dispatch('verif.save', { id, f }); toast('Tersimpan ✓', 'info'); }
  } : null);
}

AKSI.verif = a => verifDialog(a.dataset.kode);
