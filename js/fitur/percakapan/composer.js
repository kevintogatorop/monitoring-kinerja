// Kotak tulis bergaya WhatsApp (teks, 📎 lampiran, 📷 kamera) dan pembaruan linimasa tanpa mengganggu posisi gulir.
import { DOC_ACCEPT, loadThumbs } from '../berkas/berkas.js';
import { openSheet } from '../../ui/dialog.js';
import { icon } from '../../ui/ikon.js';
import { app, finePointer } from '../../ui/konteks.js';
import { timeline, timelineItems } from './timeline.js';

/** @param {{ bisaFoto: boolean, bisaDokumen: boolean, placeholder?: string }} o */
export function composerHtml({ bisaFoto, bisaDokumen, placeholder = 'Tulis catatan…' }) {
  return `<form class="composer ${bisaFoto ? 'can-photo' : ''}" id="composer">
      <div class="cbox">
        ${bisaFoto ? `<button type="button" class="cbtn" id="b-attach" aria-label="${bisaDokumen ? 'Lampirkan foto atau dokumen' : 'Lampirkan foto dari galeri'}">${icon('clip')}</button><input type="file" id="f-attach" accept="image/*" multiple hidden>${bisaDokumen ? `<input type="file" id="f-doc" accept="${DOC_ACCEPT}" multiple hidden>` : ''}` : ''}
        <textarea id="msg" rows="1" placeholder="${placeholder}"></textarea>
        ${bisaFoto ? `<label class="cbtn cam" aria-label="Ambil foto">${icon('camera')}<input type="file" id="f-cam" accept="image/*" capture="environment" hidden></label>` : ''}
      </div>
      <button class="send" type="submit" aria-label="Kirim">${icon('send')}</button>
    </form>`;
}

/** Pasang perilaku kotak tulis. kirimTeks(isi); kirimBerkas(files, keterangan). */
export function pasangComposer({ kirimTeks, kirimBerkas }) {
  const form = document.getElementById('composer');
  if (!form) return;
  const ta = document.getElementById('msg');
  const grow = () => { ta.style.height = 'auto'; ta.style.height = `${Math.min(ta.scrollHeight, 120)}px`; form.classList.toggle('has-text', !!ta.value.trim()); };
  ta.addEventListener('input', grow);
  ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && finePointer()) { e.preventDefault(); form.requestSubmit(); } });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const isi = ta.value.trim();
    if (!isi) return;
    kirimTeks(isi);
    ta.value = ''; grow();
  });
  const battach = document.getElementById('b-attach');
  if (battach) battach.addEventListener('click', () => bukaLampiran());
  for (const id of ['f-attach', 'f-cam', 'f-doc']) {
    const inp = document.getElementById(id);
    if (inp) inp.addEventListener('change', () => {
      const files = [...inp.files];
      inp.value = '';
      if (!files.length) return;
      const cap = ta.value.trim();
      ta.value = ''; grow();
      kirimBerkas(files, cap);
    });
  }
}

/** Buka pilihan lampiran (dipakai tombol 📎 dan tombol "Lapor selesai" bila bukti belum ada). */
export function bukaLampiran() {
  const fdoc = document.getElementById('f-doc');
  const foto = document.getElementById('f-attach');
  if (!foto) return;
  if (!fdoc) { foto.click(); return; }
  openSheet('<h3>Lampirkan</h3>', [
    { label: 'Foto dari galeri', icon: 'camera', run: () => foto.click() },
    { label: 'Dokumen (PDF, Word, Excel · maks 10 MB)', icon: 'file', color: '#2563eb', run: () => fdoc.click() },
  ]);
}

/** Tanda tangan isi linimasa: berubah bila ada catatan/bukti baru atau bukti selesai terkirim. */
export const chatSig = id => timelineItems(id).map(i => (i.n || i.b).id + (i.b && i.b._pending ? 'p' : '')).join(',');

/** Gulir ke bawah saat layar chat dibuka. */
export function gulirKeBawah() {
  const main = app.querySelector('.main');
  requestAnimationFrame(() => { main.scrollTop = main.scrollHeight; });
}

/** Gambar ulang linimasa bila berubah; tetap di bawah bila pengguna memang sedang di bawah. view.sig menyimpan tanda tangan terakhir. */
export function perbaruiChat(view, id) {
  const sig = chatSig(id);
  if (sig === view.sig) return;
  view.sig = sig;
  const main = app.querySelector('.main');
  const atBottom = main.scrollHeight - main.scrollTop - main.clientHeight < 150;
  document.getElementById('chat').innerHTML = timeline(id);
  loadThumbs(app);
  if (atBottom) requestAnimationFrame(() => { main.scrollTop = main.scrollHeight; });
}
