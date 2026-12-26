// Geser kartu antar kolom (layar lebar, koordinator/Kapus). Di HP: tekan lama kartu → pilihan "pindahkan ke".
import { dispatch } from '../../data/store.js';
import { esc } from '../../inti/format.js';
import { STATUS, kolomStatus } from '../../inti/kartu.js';
import { openSheet } from '../../ui/dialog.js';
import { go, render } from '../../ui/kerangka.js';
import { app, kartuById } from '../../ui/konteks.js';
import { pindahStatus } from './aksi.js';

let drag = null;
let baruSaja = false; // klik setelah geser/tekan lama tidak membuka kartu
export const barusanDigeser = () => baruSaja;
export const sedangDigeser = () => !!drag;
const tahanKlik = ms => { baruSaja = true; setTimeout(() => { baruSaja = false; }, ms); };
document.addEventListener('touchmove', e => { if (drag) e.preventDefault(); }, { passive: false });

/** Pasang geser pada wadah papan. kolom=true: layar lebar dengan kolom; false: daftar per tab (tekan lama saja). */
export function pasangSeret(root, kolom) {
  root.addEventListener('contextmenu', e => { if (e.target.closest('.kcard[data-drag]')) e.preventDefault(); });
  root.addEventListener('pointerdown', e => {
    const el = e.target.closest('.kcard[data-drag]');
    if (!el || e.button > 0) return;
    const sx = e.clientX, sy = e.clientY;
    const tekanLama = e.pointerType !== 'mouse' || !kolom;
    let mulai = false, timer = null;
    const gerak = ev => {
      if (!mulai) {
        const jarak = Math.hypot(ev.clientX - sx, ev.clientY - sy);
        if (tekanLama) { if (jarak > 10) bersih(); return; }
        if (jarak < 6) return;
        mulai = true; awal(el, sx, sy);
      }
      ev.preventDefault();
      geser(ev.clientX, ev.clientY);
    };
    const lepas = () => { const m = mulai; bersih(); if (m) akhir(); };
    const batal = () => { const m = mulai; bersih(); if (m) akhir(true); };
    function bersih() {
      clearTimeout(timer);
      window.removeEventListener('pointermove', gerak);
      window.removeEventListener('pointerup', lepas);
      window.removeEventListener('pointercancel', batal);
    }
    if (tekanLama) {
      timer = setTimeout(() => {
        bersih();
        tahanKlik(500);
        if (navigator.vibrate) navigator.vibrate(15);
        lembarPindah(kartuById(el.dataset.id));
      }, 450);
    }
    window.addEventListener('pointermove', gerak, { passive: false });
    window.addEventListener('pointerup', lepas);
    window.addEventListener('pointercancel', batal);
  });
}

function awal(el, x, y) {
  const r = el.getBoundingClientRect();
  const ghost = el.cloneNode(true);
  ghost.classList.add('ghost');
  Object.assign(ghost.style, { width: `${r.width}px`, left: `${r.left}px`, top: `${r.top}px` });
  document.body.appendChild(ghost);
  const ph = document.createElement('div');
  ph.className = 'kplaceholder';
  ph.style.height = `${r.height}px`;
  el.after(ph);
  el.classList.add('dragging-src');
  drag = { el, ghost, ph, dx: x - r.left, dy: y - r.top, x, y, dari: el.closest('.col').dataset.status };
  drag.timer = setInterval(gulirOtomatis, 16);
  document.body.classList.add('is-dragging');
}

function geser(x, y) {
  if (!drag) return;
  drag.x = x; drag.y = y;
  drag.ghost.style.left = `${x - drag.dx}px`;
  drag.ghost.style.top = `${y - drag.dy}px`;
  const col = (document.elementFromPoint(x, y) || document.body).closest('.col');
  if (!col) return;
  const body = col.querySelector('.col-body');
  const cards = [...body.querySelectorAll('.kcard:not(.dragging-src)')];
  const sebelum = cards.find(c => { const r = c.getBoundingClientRect(); return y < r.top + r.height / 2; });
  if (sebelum) body.insertBefore(drag.ph, sebelum); else body.appendChild(drag.ph);
  const kosong = body.querySelector('.col-empty');
  if (kosong) kosong.remove();
}

function gulirOtomatis() {
  if (!drag) return;
  const cols = app.querySelector('.board-cols');
  if (cols) {
    const r = cols.getBoundingClientRect();
    if (drag.x < r.left + 50) cols.scrollLeft -= 14; else if (drag.x > r.right - 50) cols.scrollLeft += 14;
  }
  const col = (document.elementFromPoint(drag.x, drag.y) || document.body).closest('.col');
  const body = col && col.querySelector('.col-body');
  if (body) {
    const r = body.getBoundingClientRect();
    if (drag.y < r.top + 40) body.scrollTop -= 10; else if (drag.y > r.bottom - 40) body.scrollTop += 10;
  }
}

function akhir(dibatalkan) {
  if (!drag) return;
  const { el, ghost, ph, dari } = drag;
  clearInterval(drag.timer);
  const col = ph.closest('.col');
  const ke = col ? col.dataset.status : dari;
  const tetangga = n => (n && n.matches('.kcard') ? kartuById(n.dataset.id) : null);
  const prev = tetangga(ph.previousElementSibling), next = tetangga(ph.nextElementSibling);
  ghost.remove(); ph.remove(); el.classList.remove('dragging-src');
  document.body.classList.remove('is-dragging');
  drag = null;
  tahanKlik(50);
  const c = kartuById(el.dataset.id);
  if (dibatalkan || !c) { render(true); return; }
  const pu = prev ? Number(prev.urutan || 0) : null, nu = next ? Number(next.urutan || 0) : null;
  const urutan = pu !== null && nu !== null ? (pu + nu) / 2 : pu !== null ? pu + 1000 : nu !== null ? nu - 1000 : 1000;
  if (ke !== kolomStatus(c.status)) pindahStatus(c, ke, { urutan });
  else if (urutan !== Number(c.urutan)) dispatch('card.save', { id: c.id, f: { urutan: String(urutan) } });
  else render(true);
}

function lembarPindah(c) {
  if (!c) return;
  openSheet(`<p class="sheet-title">${esc(c.judul)}</p><p class="muted small center">Pindahkan ke:</p>`,
    STATUS.filter(s => s.key !== kolomStatus(c.status)).map(s => ({ label: s.label, icon: s.icon, color: s.color, run: () => pindahStatus(kartuById(c.id), s.key) }))
      .concat([{ label: 'Buka kegiatan', icon: 'msg', run: () => go(`#/k/${c.id}`) }]));
}
