// Dialog, lembar bawah (sheet), dan toast.
import { esc } from '../inti/format.js';
import { icon } from './ikon.js';
import { finePointer } from './konteks.js';

export const dialogRoot = document.getElementById('dialog-root');

export function toast(msg, type = '') {
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.textContent = msg;
  document.getElementById('toasts').appendChild(t);
  setTimeout(() => t.classList.add('out'), 3500);
  setTimeout(() => t.remove(), 4000);
}

export function openDialog(html, onSubmit, onCancel) {
  dialogRoot.innerHTML = `<div class="dlg-backdrop"><form class="dlg" novalidate><span class="grab"></span>${html}<p class="err dlg-err"></p></form></div>`;
  const back = dialogRoot.firstElementChild;
  const form = back.querySelector('form');
  const cancel = () => { closeDialog(); if (onCancel) onCancel(); };
  back.addEventListener('mousedown', e => { if (e.target === back) cancel(); });
  form.addEventListener('click', e => { if (e.target.closest('[data-close]')) cancel(); });
  form.addEventListener('keydown', e => { if (e.key === 'Escape') cancel(); });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (!form.checkValidity()) { form.reportValidity(); return; }
    if (!onSubmit) { closeDialog(); return; }
    const btn = form.querySelector('button[type=submit]');
    if (btn) btn.disabled = true;
    try {
      const r = await onSubmit(form);
      if (r !== false) closeDialog();
    } catch (err) {
      const el = form.querySelector('.dlg-err');
      if (el) el.textContent = err.message;
    } finally { if (btn) btn.disabled = false; }
  });
  const first = form.querySelector('input:not([type=hidden]):not([type=checkbox]):not([type=radio]), textarea');
  if (first && finePointer()) first.focus();
  return form;
}
export function closeDialog() { dialogRoot.innerHTML = ''; }

export function openSheet(headHtml, items) {
  const dlg = openDialog(`${headHtml}<div class="sheet-items">${items.map((it, i) => `<button type="button" class="sheet-item" data-i="${i}" ${it.color ? `style="--ic:${it.color}"` : ''}>${icon(it.icon)}<span>${esc(it.label)}</span></button>`).join('')}</div>
    <div class="dlg-actions"><button type="button" class="btn" data-close>Tutup</button></div>`);
  dlg.classList.add('sheet');
  dlg.addEventListener('click', e => {
    const b = e.target.closest('[data-i]');
    if (!b) return;
    closeDialog();
    items[Number(b.dataset.i)].run();
  });
}
