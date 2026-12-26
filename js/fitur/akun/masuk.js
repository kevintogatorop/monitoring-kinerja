// Layar masuk (email + PIN).
import { login, state } from '../../data/store.js';
import { esc } from '../../inti/format.js';
import { render } from '../../ui/kerangka.js';
import { app, APP_NAME, APP_SUB } from '../../ui/konteks.js';

export function renderLogin() {
  if (app.querySelector('.login')) return;
  const demo = state.backend && state.backend.demo;
  const demoUsers = demo ? [
    ['kapus@demo.id', 'Kepala Puskesmas', 'Admin'], ['bidan@demo.id', 'Bidan Koordinator', 'Admin klaster 2'],
    ['gizi@demo.id', 'Petugas Gizi', 'Staf'], ['dinkes@demo.id', 'Tim Monev Dinkes', 'Pengamat'],
  ] : [];
  app.innerHTML = `
  <div class="login">
    <div class="login-hero"><img src="icons/icon-192.png" alt=""><h1>${esc(APP_NAME)}</h1><p>${esc(APP_SUB)}</p></div>
    <form class="login-card" id="login-form">
      ${state.needLogin ? '<p class="warn-box">Sesi berakhir. Silakan masuk lagi; perubahan yang belum terkirim tetap aman.</p>' : ''}
      <label>Email<input id="lg-email" type="email" autocomplete="username" required value="${esc(state.me ? state.me.email || '' : '')}"></label>
      <label>PIN (6 angka)<input id="lg-pin" type="password" inputmode="numeric" autocomplete="current-password" pattern="\\d{6}" maxlength="6" required></label>
      <button class="btn primary block lg" type="submit">Masuk</button>
      <p class="err" id="lg-err"></p>
      ${demo ? `<div class="demo-users"><p class="muted small">Mode demo — pilih akun contoh (PIN <b>123456</b>):</p>
        ${demoUsers.map(([e, n, r]) => `<button type="button" class="demo-user" data-email="${e}"><b>${n}</b><span>${r}</span></button>`).join('')}</div>` : ''}
    </form>
  </div>`;
  const form = document.getElementById('login-form');
  form.querySelectorAll('[data-email]').forEach(b => b.addEventListener('click', () => {
    document.getElementById('lg-email').value = b.dataset.email;
    document.getElementById('lg-pin').value = '123456';
  }));
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const btn = form.querySelector('button[type=submit]');
    btn.disabled = true; btn.textContent = 'Memeriksa…';
    try {
      await login(document.getElementById('lg-email').value, document.getElementById('lg-pin').value);
      app.innerHTML = '';
      render(true);
    } catch (err) {
      document.getElementById('lg-err').textContent = err.message;
      btn.disabled = false; btn.textContent = 'Masuk';
    }
  });
}
