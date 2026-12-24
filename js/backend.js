// Penghubung ke server: Apps Script (nyata) atau backend demo di perangkat.
import { kv, files } from './idb.js';
import { boardRole, canEdit, canView, uid, nowIso, isDocName } from './core.js';
import { demoSeed } from './demo-seed.js';

export class ApiError extends Error {
  constructor(msg, code) { super(msg); this.code = code; }
}

/* ===================== Backend Apps Script ===================== */

export class RemoteBackend {
  constructor(url) { this.url = url; this.demo = false; }
  async call(action, payload = {}, token) {
    let res;
    try {
      res = await fetch(this.url, {
        method: 'POST',
        // text/plain menghindari preflight CORS yang tidak didukung Apps Script
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action, token, ...payload }),
        redirect: 'follow',
        // tanpa cookie Google: menghindari gangguan bila HP masuk ke beberapa akun Google sekaligus
        credentials: 'omit',
      });
    } catch (e) {
      throw new ApiError('Tidak dapat terhubung ke server', 'offline');
    }
    // Google membalas halaman web (bukan data) saat terlalu banyak permintaan serentak: anggap "sibuk"
    if (res.status === 429 || res.status >= 500) throw new ApiError('Server sedang sibuk', 'busy');
    let json;
    try { json = await res.json(); } catch { throw new ApiError('Server sedang sibuk', 'busy'); }
    if (!json.ok) throw new ApiError(json.error || 'Gagal', json.code || 'error');
    return json;
  }
}

/* ===================== Backend demo (tanpa server) ===================== */

const DEMO_KEY = 'demo-db';

async function sha(s) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

// sama dengan Code.gs: impor ulang tidak menyentuh isian staf
const IMPOR_KEEP = ['board_id', 'periode', 'status', 'progres', 'urutan', 'arsip', 'anggota', 'tgl_mulai', 'tgl_target', 'alasan', 'rencana', 'tgl_target_baru'];

export class DemoBackend {
  constructor() { this.demo = true; }

  async load() {
    let db = await kv.get(DEMO_KEY);
    if (!db) {
      db = demoSeed();
      for (const u of db.users) { u.salt = uid('s'); u.pin_hash = await sha(u.salt + '123456'); }
      await kv.set(DEMO_KEY, db);
    }
    return db;
  }
  save(db) { return kv.set(DEMO_KEY, db); }
  async reset() { await kv.del(DEMO_KEY); }

  pub(u, withEmail) {
    const o = { id: u.id, nama: u.nama, jabatan: u.jabatan, peran: u.peran, aktif: u.aktif };
    if (withEmail) o.email = u.email;
    return o;
  }
  // Sama dengan dataFor_ di Code.gs: tanpa `since` = semua data, dengan `since` = hanya yang berubah.
  dataFor(db, me, since) {
    const boards = db.boards.filter(b => b.arsip !== 'ya' && canView(me, b.id, db.members));
    const ids = new Set(boards.map(b => b.id));
    const visible = new Set(db.cards.filter(c => ids.has(c.board_id) && c.arsip !== 'ya').map(c => c.id));
    const res = {
      users: db.users.map(u => this.pub(u, me.peran === 'admin')),
      boards,
      members: db.members.filter(m => ids.has(m.board_id)),
      serverTime: this.reqTime || nowIso(),
      fitur: 'rpk3',
      delta: false,
    };
    if (!since) {
      res.cards = db.cards.filter(c => visible.has(c.id));
      res.notes = db.notes.filter(n => visible.has(n.kartu_id));
      res.bukti = db.bukti.filter(b => visible.has(b.kartu_id) && b.arsip !== 'ya');
    } else {
      const s = new Date(new Date(since).getTime() - 120000).toISOString();
      res.delta = true;
      res.cards = db.cards.filter(c => (c.diubah || c.dibuat) > s).map(c => (visible.has(c.id) ? c : { id: c.id, _hapus: 'ya' }));
      res.notes = db.notes.filter(n => n.waktu > s && visible.has(n.kartu_id));
      res.bukti = db.bukti.filter(b => (b.diubah || b.waktu) > s && visible.has(b.kartu_id));
    }
    return structuredClone(res);
  }
  async auth(db, token) {
    const s = db.sessions.find(x => x.token === token);
    const u = s && db.users.find(x => x.id === s.user_id && x.aktif === 'ya');
    if (!u) throw new ApiError('Sesi berakhir, silakan masuk lagi', 'auth');
    return u;
  }

  async call(action, p = {}, token) {
    if (!navigator.onLine) throw new ApiError('Tidak dapat terhubung ke server', 'offline'); // tiru kondisi offline
    await new Promise(r => setTimeout(r, 120)); // terasa seperti jaringan
    this.reqTime = nowIso();
    const db = await this.load();
    if (action === 'login') {
      const email = String(p.email || '').trim().toLowerCase();
      const u = db.users.find(x => x.email === email);
      if (!u || u.aktif !== 'ya' || (await sha(u.salt + String(p.pin || ''))) !== u.pin_hash) {
        throw new ApiError('Email atau PIN salah', 'auth_failed');
      }
      const t = uid('t');
      db.sessions.push({ token: t, user_id: u.id });
      await this.save(db);
      return { token: t, me: this.pub(u, true), data: this.dataFor(db, u) };
    }
    const me = await this.auth(db, token);
    const E = (m, c = 'invalid') => { throw new ApiError(m, c); };
    switch (action) {
      case 'logout':
        db.sessions = db.sessions.filter(s => s.token !== token);
        await this.save(db);
        return {};
      case 'data':
        return { me: this.pub(me, true), data: this.dataFor(db, me, p.since) };
      case 'sync': {
        const results = [];
        for (const op of p.ops || []) {
          try { await this.applyOp(db, me, op); results.push({ opId: op.opId, ok: true }); }
          catch (e) { results.push({ opId: op.opId, ok: false, error: e.message, code: e.code || 'error' }); }
        }
        await this.save(db);
        return { results, me: this.pub(me, true), data: this.dataFor(db, me, p.since) };
      }
      case 'file': {
        const b = db.bukti.find(x => x.id === p.id);
        if (!b) E('Bukti tidak ditemukan');
        const f = await files.get(`demo:${p.size === 'thumb' ? b.thumb_id || b.file_id : b.file_id}`);
        if (!f) E('Berkas demo tidak ada');
        return f;
      }
      case 'changePin': {
        if ((await sha(me.salt + String(p.lama || ''))) !== me.pin_hash) E('PIN lama salah');
        if (!/^\d{6}$/.test(String(p.baru || ''))) E('PIN baru harus 6 angka');
        me.salt = uid('s'); me.pin_hash = await sha(me.salt + p.baru);
        await this.save(db);
        return {};
      }
      case 'saveUser': {
        if (me.peran !== 'admin') E('Hanya admin', 'denied');
        const u = p.user || {};
        const email = String(u.email || '').trim().toLowerCase();
        if (!email.includes('@')) E('Email tidak valid');
        if (!u.nama) E('Nama wajib diisi');
        const dup = db.users.find(x => x.email === email && x.id !== u.id);
        if (dup) E(`Email sudah dipakai ${dup.nama}`);
        let row = u.id && db.users.find(x => x.id === u.id);
        const active = db.users.filter(x => x.aktif === 'ya').length;
        if (!row) {
          if (active >= 50) E('Batas 50 pengguna aktif tercapai');
          if (!/^\d{6}$/.test(String(u.pin || ''))) E('PIN awal harus 6 angka');
          row = { id: uid('u'), dibuat: nowIso() };
          db.users.push(row);
        } else if (u.aktif === 'ya' && row.aktif !== 'ya' && active >= 50) {
          E('Batas 50 pengguna aktif tercapai');
        }
        if (row.id === me.id && (u.peran !== 'admin' || u.aktif !== 'ya')) E('Anda tidak bisa menurunkan peran atau menonaktifkan akun sendiri');
        Object.assign(row, { nama: u.nama, email, jabatan: u.jabatan || '', peran: u.peran, aktif: u.aktif === 'ya' ? 'ya' : 'tidak', diubah: nowIso() });
        if (u.pin) {
          if (!/^\d{6}$/.test(String(u.pin))) E('PIN harus 6 angka');
          row.salt = uid('s'); row.pin_hash = await sha(row.salt + u.pin);
        }
        await this.save(db);
        return { user: this.pub(row, true), data: this.dataFor(db, me) };
      }
      case 'saveBoard': {
        const b = p.board || {};
        let row = b.id && db.boards.find(x => x.id === b.id);
        if (row ? boardRole(me, row.id, db.members) !== 'admin' : me.peran !== 'admin') E('Tidak punya izin', 'denied');
        if (!row) { row = { id: uid('b'), dibuat: nowIso(), urutan: String(db.boards.length + 1), arsip: '' }; db.boards.push(row); }
        for (const f of ['nama', 'deskripsi', 'warna', 'urutan', 'arsip']) if (b[f] !== undefined) row[f] = String(b[f]);
        if (!row.nama) E('Nama papan wajib diisi');
        await this.save(db);
        return { data: this.dataFor(db, me) };
      }
      case 'setMember': {
        if (boardRole(me, p.board_id, db.members) !== 'admin') E('Hanya admin papan', 'denied');
        db.members = db.members.filter(m => !(m.board_id === p.board_id && m.user_id === p.user_id));
        if (p.peran) db.members.push({ id: uid('m'), board_id: p.board_id, user_id: p.user_id, peran: p.peran });
        await this.save(db);
        return { data: this.dataFor(db, me) };
      }
      default:
        E('Aksi tidak dikenal');
    }
  }

  async applyOp(db, me, op) {
    const d = op.data || {};
    const E = (m, c = 'invalid') => { throw new ApiError(m, c); };
    if (op.type === 'card.save') {
      let c = db.cards.find(x => x.id === d.id);
      const existed = !!c;
      if (c) {
        if (!canEdit(me, c.board_id, db.members)) E('Tidak punya izin mengubah kartu ini', 'denied');
        if (d.board_id && d.board_id !== c.board_id && !canEdit(me, d.board_id, db.members)) E('Tidak punya izin di papan tujuan', 'denied');
      } else {
        if (!canEdit(me, d.board_id, db.members)) E('Tidak punya izin menambah kartu', 'denied');
        c = { id: d.id, status: 'belum', progres: '0', dibuat_oleh: me.id, dibuat: nowIso(), arsip: '' };
        db.cards.push(c);
      }
      const keep = existed && d._impor ? IMPOR_KEEP : [];
      for (const [k, v] of Object.entries(d)) if (!k.startsWith('_') && k !== 'id' && !keep.includes(k)) c[k] = String(v ?? '');
      c.diubah = nowIso(); c.diubah_oleh = me.id;
      if (d._log && !db.notes.some(n => n.id === d._log.id)) {
        db.notes.push({ id: d._log.id, kartu_id: c.id, user_id: me.id, tipe: 'aktivitas', isi: d._log.isi, waktu: nowIso() });
      }
    } else if (op.type === 'note.add') {
      if (db.notes.some(n => n.id === d.id)) return;
      const c = db.cards.find(x => x.id === d.kartu_id);
      if (!c || !canView(me, c.board_id, db.members)) E('Tidak punya izin', 'denied');
      db.notes.push({ id: d.id, kartu_id: d.kartu_id, user_id: me.id, tipe: 'komentar', isi: d.isi, waktu: nowIso() });
    } else if (op.type === 'bukti.add') {
      if (db.bukti.some(b => b.id === d.id)) return;
      const c = db.cards.find(x => x.id === d.kartu_id);
      if (!c || !canEdit(me, c.board_id, db.members)) E('Tidak punya izin mengunggah bukti', 'denied');
      if (!/^image\//.test(d.mime || 'image/jpeg') && boardRole(me, c.board_id, db.members) !== 'admin') E('Dokumen final hanya bisa diunggah admin klaster', 'denied');
      const fid = uid('f'), tid = uid('f');
      await files.set(`demo:${fid}`, { mime: d.mime, data: d.full });
      if (d.thumb) await files.set(`demo:${tid}`, { mime: 'image/jpeg', data: d.thumb });
      db.bukti.push({ id: d.id, kartu_id: d.kartu_id, user_id: me.id, file_id: fid, thumb_id: d.thumb ? tid : '',
        nama: d.nama, keterangan: d.keterangan || '', waktu: nowIso(), arsip: '', diubah: nowIso(),
        ukuran: String(Math.floor(String(d.full || '').replace(/=+$/, '').length * 3 / 4)) });
    } else if (op.type === 'bukti.del') {
      const b = db.bukti.find(x => x.id === d.id);
      if (!b) return;
      const c = db.cards.find(x => x.id === b.kartu_id);
      if (!c || !canEdit(me, c.board_id, db.members)) E('Tidak punya izin', 'denied');
      if (isDocName(b.nama) && boardRole(me, c.board_id, db.members) !== 'admin') E('Dokumen final hanya bisa dihapus admin klaster', 'denied');
      b.arsip = 'ya';
      b.diubah = nowIso();
    } else E('Operasi tidak dikenal');
  }
}
