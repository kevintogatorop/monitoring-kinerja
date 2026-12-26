// Status aplikasi + mesin sinkron offline.
// Alur: setiap perubahan → antrean (IndexedDB) → diterapkan langsung ke tampilan → dikirim ke server saat online.
import { kv, outbox, files, clearAll } from './idb.js';
import { applyOp } from '../inti/ops.js';
import { uid, nowIso } from '../inti/format.js';
import { RemoteBackend, DemoBackend, ApiError } from './backend.js';

const listeners = new Set();
let syncTimer = null;
let server = null; // salinan terakhir dari server
let lastFull = 0;   // kapan terakhir mengunduh data penuh
let needFull = false;
export const FITUR = 'pkp1'; // versi data PKP dari server yang dipahami aplikasi ini
export const FITUR_KARTU = 'k1'; // papan kerja: server mengirim kartu (Code.gs pkp2 ke atas)
const FULL_EVERY = 6 * 3600e3; // unduh penuh sesekali sebagai pengaman

export const state = {
  backend: null,
  token: null,
  me: null,
  data: null,       // data server + perubahan yang belum terkirim
  pending: 0,
  syncing: false,
  online: navigator.onLine,
  lastSync: null,
  needLogin: false,
};

export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function emit() { listeners.forEach(fn => fn(state)); }

export async function init() {
  const url = (window.RPK_CONFIG && window.RPK_CONFIG.API_URL || '').trim();
  state.backend = url ? new RemoteBackend(url) : new DemoBackend();
  const session = await kv.get('session');
  server = await kv.get('snapshot');
  if (server && !server.indikator) await tinggalkanRpk();
  state.lastSync = await kv.get('lastSync');
  lastFull = (await kv.get('lastFull')) || 0;
  if (session && server) {
    state.token = session.token;
    state.me = session.me;
  }
  await rebuild();
  window.addEventListener('online', () => { state.online = true; emit(); sync(); });
  window.addEventListener('offline', () => { state.online = false; emit(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
  setInterval(() => { if (!document.hidden) sync(); }, 60000);
  if (state.token) sync();
}

async function rebuild() {
  if (!server) { state.data = null; state.pending = 0; emit(); return; }
  const data = structuredClone(server);
  const ops = await outbox.all();
  for (const op of ops) applyOp(data, op, state.me);
  state.data = data;
  state.pending = ops.length;
  emit();
}

// Salinan di HP masih versi RPK: pertahankan akun & klaster, buang kegiatan, antrean, dan foto RPK.
async function tinggalkanRpk() {
  server = kosongkan(server);
  for (const op of await outbox.all()) await outbox.del(op.seq);
  await Promise.all([files.delPrefix('cache:'), files.delPrefix('pending:')]);
  await kv.set('snapshot', server);
}
const kosongkan = d => ({ users: d.users || [], boards: d.boards || [], members: d.members || [], serverTime: d.serverTime, fitur: d.fitur || '',
  indikator: [], verifikasi: [], profil: [], notes: [], bukti: [], cards: [] });

// Gabungkan jawaban server. Jawaban "delta" hanya berisi baris yang berubah.
async function saveServer(res) {
  const d = res.data.fitur === FITUR ? res.data : kosongkan(res.data); // server belum diperbarui: aplikasi hanya menampilkan pemberitahuan
  if (d.delta && server) {
    const prevBoards = server.boards.map(b => b.id).sort().join();
    const merge = (list, rows, drop) => {
      const m = new Map(list.map(x => [x.id, x]));
      rows.forEach(r => { if (drop(r)) m.delete(r.id); else m.set(r.id, r); });
      return [...m.values()];
    };
    const boardIds = new Set(d.boards.map(b => b.id));
    server.users = d.users;
    server.boards = d.boards;
    server.members = d.members;
    server.indikator = merge(server.indikator, d.indikator, () => false);
    server.verifikasi = merge(server.verifikasi, d.verifikasi, () => false);
    server.profil = d.profil;
    server.notes = merge(server.notes, d.notes, () => false);
    server.bukti = merge(server.bukti, d.bukti, r => r.arsip === 'ya');
    server.cards = merge(server.cards || [], d.cards || [], r => r._hapus === 'ya' || r.arsip === 'ya');
    server.serverTime = d.serverTime;
    server.fitur = d.fitur || '';
    // server baru saja mulai mengirim kartu: kartu lama belum ada di HP, perlu unduh penuh
    if ((d.kartu || '') !== (server.kartu || '')) needFull = true;
    server.kartu = d.kartu || '';
    // akses ke papan berubah (mis. baru ditambahkan ke papan): perlu unduh penuh
    if (d.boards.map(b => b.id).sort().join() !== prevBoards) needFull = true;
  } else {
    server = d;
    lastFull = Date.now();
    needFull = false;
    await kv.set('lastFull', lastFull);
  }
  if (res.me) state.me = res.me;
  await kv.set('snapshot', server);
  await kv.set('session', { token: state.token, me: state.me });
}

export async function login(email, pin) {
  const res = await state.backend.call('login', { email, pin });
  const prev = await kv.get('session');
  if (prev && prev.me && prev.me.id !== res.me.id) await outbox.clear(); // antrean milik pengguna lain
  state.token = res.token;
  state.me = res.me;
  state.needLogin = false;
  await saveServer(res);
  state.lastSync = nowIso();
  await kv.set('lastSync', state.lastSync);
  await rebuild();
  sync();
}

export async function logout() {
  try { if (state.token) await state.backend.call('logout', {}, state.token); } catch { /* offline: tetap keluar */ }
  // Hapus data sesi & salinan foto dari perangkat (data demo tetap disimpan).
  await Promise.all([kv.del('session'), kv.del('snapshot'), kv.del('lastSync'), kv.del('lastFull'), outbox.clear(),
    files.delPrefix('cache:'), files.delPrefix('pending:')]);
  server = null;
  Object.assign(state, { token: null, me: null, data: null, pending: 0, needLogin: false });
  emit();
}

/** Catat perubahan isian/catatan/bukti. Bekerja juga saat offline. */
export async function dispatch(type, data) {
  const op = { opId: uid('op'), type, data, t: nowIso() };
  if (type === 'bukti.add' && data.thumb) {
    await files.set(`pending:${data.id}`, { mime: 'image/jpeg', data: data.thumb });
  } else if (type === 'bukti.add' && data.full) {
    // dokumen (PDF/Word/Excel): simpan salinan agar bisa dibuka sebelum terkirim
    await files.set(`pending:${data.id}`, { mime: data.mime, data: data.full });
  }
  await outbox.add(op);
  applyOp(state.data, op, state.me);
  state.pending++;
  emit();
  clearTimeout(syncTimer);
  syncTimer = setTimeout(sync, 1200);
}

/** Catat banyak perubahan sekaligus (impor RPK): satu transaksi IndexedDB, satu kali gambar ulang. */
export async function dispatchMany(list) {
  if (!list.length) return;
  const ops = list.map(([type, data]) => ({ opId: uid('op'), type, data, t: nowIso() }));
  await outbox.addMany(ops);
  ops.forEach(op => applyOp(state.data, op, state.me));
  state.pending += ops.length;
  emit();
  clearTimeout(syncTimer);
  syncTimer = setTimeout(sync, 1200);
}

let syncing = null;
let busyCount = 0;   // berapa kali berturut-turut server sibuk
let retryTimer = null;
// Coba lagi diam-diam: 3 s, 6 s, 12 s, ... maks 60 s, plus acak 0-3 s agar 40 HP tidak serentak mengulang
function scheduleRetry() {
  clearTimeout(retryTimer);
  const wait = Math.min(60000, 3000 * 2 ** Math.min(busyCount - 1, 5)) + Math.random() * 3000;
  retryTimer = setTimeout(sync, wait);
}

export function sync() {
  if (!state.token || state.needLogin) return Promise.resolve();
  if (syncing) return syncing;
  syncing = doSync().finally(() => { syncing = null; });
  return syncing;
}

async function doSync() {
  state.syncing = true;
  emit();
  const errors = [];
  let busy = false;
  try {
    const ops = await outbox.all();
    // Urutan antrean dipertahankan: "lapor selesai" harus tiba SETELAH foto buktinya.
    // Operasi ringan digabung maks 25 per kiriman; foto/dokumen dikirim satu per satu.
    const batches = [];
    for (const o of ops) {
      const last = batches[batches.length - 1];
      if (o.type !== 'bukti.add' && last && last[0].type !== 'bukti.add' && last.length < 25) last.push(o);
      else batches.push([o]);
    }
    let res = null;
    const since = () => (!needFull && server && server.serverTime && server.fitur === FITUR && Date.now() - lastFull < FULL_EVERY) ? server.serverTime : undefined;
    for (const batch of batches) {
      res = await state.backend.call('sync', { since: since(), ops: batch.map(({ opId, type, data }) => ({ opId, type, data })) }, state.token);
      for (const r of res.results) {
        const op = batch.find(o => o.opId === r.opId);
        if (!op) continue;
        if (r.ok || r.code === 'denied' || r.code === 'invalid') {
          await outbox.del(op.seq);
          if (!r.ok) errors.push(r.error);
        } else if (r.code === 'busy') busy = true; // tetap di antrean, dikirim ulang
      }
      await saveServer(res);
    }
    if (!res) {
      res = await state.backend.call('data', { since: since() }, state.token);
      await saveServer(res);
    }
    if (needFull) { // akses papan berubah sejak unduhan terakhir
      res = await state.backend.call('data', {}, state.token);
      await saveServer(res);
    }
    state.online = true;
    state.lastSync = nowIso();
    await kv.set('lastSync', state.lastSync);
  } catch (e) {
    if (e instanceof ApiError && e.code === 'offline') state.online = false;
    else if (e instanceof ApiError && e.code === 'auth') state.needLogin = true;
    else if (e instanceof ApiError && e.code === 'busy') busy = true;
    else errors.push(e.message);
  } finally {
    if (busy) {
      busyCount++;
      scheduleRetry();
      // pesan hanya sekali, setelah 3 kali berturut-turut sibuk; data tetap aman di HP
      if (busyCount === 3) errors.push('Server sedang sibuk. Perubahan tersimpan di HP dan akan terkirim otomatis.');
    } else busyCount = 0;
    state.syncing = false;
    await rebuild();
    if (errors.length) window.dispatchEvent(new CustomEvent('rpk-error', { detail: errors.join('\n') }));
  }
}

/** Aksi admin dan ganti PIN: harus online. */
export async function adminCall(action, payload) {
  if (!navigator.onLine) throw new ApiError('Fitur ini perlu koneksi internet', 'offline');
  const res = await state.backend.call(action, payload, state.token);
  if (res.data) { await saveServer(res); await rebuild(); }
  return res;
}

/** Ambil gambar bukti (cache di perangkat agar bisa dilihat offline). */
export async function getFile(buktiId, size = 'thumb') {
  const key = `cache:${size}:${buktiId}`;
  const cached = await files.get(key);
  if (cached) return cached;
  const pend = await files.get(`pending:${buktiId}`);
  if (pend) return pend;
  if (!state.online) return null;
  try {
    const res = await state.backend.call('file', { id: buktiId, size }, state.token);
    const f = { mime: res.mime, data: res.data };
    await files.set(key, f);
    return f;
  } catch { return null; }
}

export async function resetDemo() {
  if (state.backend && state.backend.demo) {
    await state.backend.reset();
    await clearAll();
    location.reload();
  }
}
