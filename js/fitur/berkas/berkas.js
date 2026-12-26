// Foto & dokumen bukti: kompres, unggah, gambar kecil, dan penampil.
import { dispatch, getFile, state } from '../../data/store.js';
import { esc, fmtTime, uid } from '../../inti/format.js';
import { isDocName } from '../../inti/izin.js';
import { toast } from '../../ui/dialog.js';
import { icon } from '../../ui/ikon.js';
import { AKSI } from '../../ui/kerangka.js';
import { D, userById } from '../../ui/konteks.js';

// Dokumen yang boleh dilampirkan (selain foto). Batas 10 MB per berkas: kiriman jadi ±13 MB setelah base64.
const DOC_TYPES = {
  pdf: { mime: 'application/pdf', label: 'PDF', color: '#b91c1c' },
  docx: { mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', label: 'Word', color: '#2563eb' },
  xlsx: { mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', label: 'Excel', color: '#15803d' },
};
const DOC_MAX = 10 * 1024 * 1024;
export const docKind = name => { const m = /\.([a-z0-9]+)$/i.exec(name || ''); return m && DOC_TYPES[m[1].toLowerCase()] ? m[1].toLowerCase() : null; };
export const docTile = (b, withName = true) => { const k = DOC_TYPES[docKind(b.nama)]; return `<span class="pdf doc" style="--dc:${k.color}">${icon('file')}<b>${k.label}</b>${withName ? `<span>${esc(b.nama)}</span>` : ''}</span>`; };
export const DOC_ACCEPT = Object.keys(DOC_TYPES).map(k => `.${k},${DOC_TYPES[k].mime}`).join(',');

async function imageToBase64(file, maxDim, quality) {
  let src;
  try { src = await createImageBitmap(file); } catch {
    src = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
  }
  const s = Math.min(1, maxDim / Math.max(src.width, src.height));
  const cv = document.createElement('canvas');
  cv.width = Math.round(src.width * s); cv.height = Math.round(src.height * s);
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.drawImage(src, 0, 0, cv.width, cv.height);
  return cv.toDataURL('image/jpeg', quality).split(',')[1];
}
const fileToBase64 = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(f); });

/**
 * Kompres & antrekan berkas bukti untuk satu indikator atau kartu.
 * induk = { id, judul, bolehDokumen } — bolehDokumen: hanya admin klaster yang mengunggah dokumen final.
 */
export async function uploadFiles(induk, list, keterangan) {
  let n = 0;
  for (const f of list) {
    try {
      let full, thumb = '', mime = 'image/jpeg', nama = f.name;
      const kind = docKind(f.name) || Object.keys(DOC_TYPES).find(k => DOC_TYPES[k].mime === f.type);
      if (kind && !induk.bolehDokumen) {
        toast(`${f.name}: dokumen hanya bisa diunggah admin klaster. Kirim foto saja, atau minta admin klaster mengunggah dokumennya.`, 'error'); continue;
      }
      if (kind) {
        if (f.size > DOC_MAX) { toast(`${f.name}: ${(f.size / 1048576).toFixed(1)} MB, maksimal 10 MB per berkas. Untuk Word bergambar, simpan sebagai PDF agar lebih kecil.`, 'error'); continue; }
        if (!f.size) { toast(`${f.name}: berkas kosong`, 'error'); continue; }
        full = await fileToBase64(f); mime = DOC_TYPES[kind].mime;
        if (!docKind(nama)) nama = `${nama}.${kind}`;
      } else if (/\.(doc|xls|ppt|pptx)$/i.test(f.name)) {
        toast(`${f.name}: format lama/belum didukung. Simpan ulang sebagai .docx, .xlsx, atau PDF.`, 'error'); continue;
      } else if (f.type.startsWith('image/')) {
        // cukup jelas untuk bukti, sekitar separuh ukuran sebelumnya (hemat kuota HP dan ruang Drive)
        full = await imageToBase64(f, 1280, 0.72);
        thumb = await imageToBase64(f, 400, 0.65);
        nama = `${f.name.replace(/\.\w+$/, '')}.jpg`;
      } else { toast(`${f.name}: jenis berkas tidak didukung`, 'error'); continue; }
      const ukuran = kind ? f.size : Math.floor(full.replace(/=+$/, '').length * 3 / 4);
      await dispatch('bukti.add', { id: uid('bk'), kartu_id: induk.id, judul: induk.judul, nama, keterangan, mime, full, thumb, ukuran });
      n++;
    } catch { toast(`Gagal memproses ${f.name}`, 'error'); }
  }
  if (n) toast(state.online ? 'Berkas terkirim ✓' : 'Berkas disimpan di HP, dikirim otomatis saat ada sinyal.', 'info');
}

export function loadThumbs(root) {
  for (const img of root.querySelectorAll('img[data-thumb]:not([data-loading])')) {
    img.dataset.loading = '1';
    getFile(img.dataset.thumb, 'thumb').then(f => {
      if (f) img.src = `data:${f.mime};base64,${f.data}`;
      else { img.alt = 'Belum tersedia offline'; img.classList.add('missing'); }
    });
  }
}

async function viewBukti(bid) {
  const bk = D().bukti.find(b => b.id === bid);
  if (!bk) return;
  const box = document.createElement('div');
  box.className = 'lightbox';
  box.innerHTML = `<button class="ab-btn lb-close" aria-label="Tutup">${icon('x')}</button><div class="lb-body"><div class="spinner"></div></div><div class="lb-cap">${esc(bk.keterangan || bk.nama)}<br><small>${esc((userById(bk.user_id) || {}).nama || '')} · ${fmtTime(bk.waktu)}</small></div>`;
  box.addEventListener('click', e => { if (e.target === box || e.target.closest('.lb-close')) box.remove(); });
  document.body.appendChild(box);
  const f = (!bk._pending && await getFile(bid, 'full')) || await getFile(bid, 'thumb');
  const body = box.querySelector('.lb-body');
  if (!f) { body.innerHTML = `<p>${docKind(bk.nama) ? 'Berkas' : 'Foto'} belum tersedia offline.</p>`; return; }
  const kind = docKind(bk.nama);
  if (kind || !/^image\//.test(f.mime)) {
    const blob = await (await fetch(`data:${f.mime};base64,${f.data}`)).blob();
    const url = URL.createObjectURL(blob);
    const k = DOC_TYPES[kind] || { label: 'Berkas', color: '#475569' };
    body.innerHTML = `<div class="doc-view">${docTile(bk)}<span class="muted small">${blob.size >= 1048576 ? `${(blob.size / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(blob.size / 1024))} KB`}</span>
      ${kind === 'pdf' ? `<a class="btn primary" href="${url}" target="_blank" rel="noopener">${icon('file')} Buka PDF</a>` : ''}
      <a class="btn ${kind === 'pdf' ? '' : 'primary'}" href="${url}" download="${esc(bk.nama)}">${icon('download')} Unduh ${k.label}</a>
      ${kind && kind !== 'pdf' ? `<span class="muted small">Dibuka dengan ${kind === 'docx' ? 'Word / Google Dokumen' : 'Excel / Google Spreadsheet'} di HP.</span>` : ''}</div>`;
  } else body.innerHTML = `<img src="data:${f.mime};base64,${f.data}" alt="">`;
}

AKSI['bukti-view'] = a => viewBukti(a.dataset.bid);
AKSI['bukti-del'] = a => {
  const bk = D().bukti.find(x => x.id === a.dataset.bid);
  const what = bk && isDocName(bk.nama) ? `dokumen "${bk.nama}"` : 'foto ini';
  if (confirm(`Hapus ${what}? (Berkas asli tetap tersimpan di Google Drive.)`)) dispatch('bukti.del', { id: a.dataset.bid });
};
