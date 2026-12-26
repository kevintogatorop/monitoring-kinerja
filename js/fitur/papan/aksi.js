// Mengubah kartu: pindah status (tombol besar / geser), centang checklist. Semua lewat dispatch → antrean → server.
import { dispatch } from '../../data/store.js';
import { esc, uid } from '../../inti/format.js';
import { aksiKartu, bacaChecklist, cekPindah, labelStatus, teksPindah } from '../../inti/kartu.js';
import { openDialog, toast } from '../../ui/dialog.js';
import { AKSI, render } from '../../ui/kerangka.js';
import { buktiOf, kartuById } from '../../ui/konteks.js';
import { peranSaya } from './pilih.js';
import { bukaLampiran } from '../percakapan/composer.js';

const jumlahBukti = c => buktiOf(c.id).length;

/** Pindahkan kartu ke status `ke`. Meminta alasan bila perlu; menolak dengan pesan yang jelas bila belum boleh. */
export function pindahStatus(c, ke, { urutan } = {}) {
  const peran = peranSaya(c);
  const tombol = aksiKartu(peran, c).find(a => a.ke === ke);
  const kirim = alasan => {
    const galat = cekPindah(peran, c, ke, { alasan, jumlahBukti: jumlahBukti(c) });
    if (galat) {
      toast(galat, 'error');
      if (ke === 'diperiksa' && !jumlahBukti(c)) bukaLampiran();
      render(true);
      return false;
    }
    const dari = c.status; // dibaca sebelum dispatch mengubah kartu
    dispatch('card.status', { id: c.id, ke, alasan: alasan || '', ...(urutan !== undefined ? { urutan } : {}),
      _log: { id: uid('n'), isi: teksPindah(dari, ke, alasan) } });
    const pesan = ke === 'diperiksa' ? 'Terkirim ke koordinator untuk diperiksa ✓'
      : ke === 'selesai' ? 'Disetujui ✓'
        : dari === 'diperiksa' && ke === 'berjalan' ? 'Dikembalikan ke penanggung jawab'
          : `Dipindah ke ${labelStatus(ke)}`;
    toast(pesan, 'info');
    return true;
  };
  if (tombol && tombol.alasan) { mintaAlasan(c, tombol.label, kirim); return; }
  kirim('');
}

function mintaAlasan(c, label, kirim) {
  openDialog(`<h3>${esc(label)}</h3><p class="small">${esc(c.judul)}</p>
    <label>Alasan / yang perlu diperbaiki *<textarea name="alasan" rows="3" maxlength="500" required placeholder="Contoh: foto kegiatan belum ada, daftar hadir belum ditandatangani"></textarea></label>
    <div class="dlg-actions"><button type="button" class="btn" data-close>Batal</button><button class="btn primary" type="submit">${esc(label)}</button></div>`,
  form => kirim(new FormData(form).get('alasan').trim()), () => render(true));
}

/** Centang / batal centang satu langkah checklist. */
export function centang(c, item, ok) {
  const t = (bacaChecklist(c.checklist).find(x => x.id === item) || {}).t || '';
  dispatch('card.cek', { id: c.id, item, ok, _log: { id: uid('n'), isi: `${ok ? 'mencentang' : 'membatalkan centang'}: ${t}` } });
}

AKSI['kartu-status'] = a => { const c = kartuById(a.dataset.id); if (c) pindahStatus(c, a.dataset.ke); };
AKSI['kartu-cek'] = a => { const c = kartuById(a.dataset.id); if (c) centang(c, a.dataset.item, a.getAttribute('aria-checked') !== 'true'); };
