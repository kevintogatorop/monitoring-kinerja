// Penghubung ke server: Apps Script (nyata) atau backend demo di perangkat.
import { kv, files } from './idb.js';
import { boardRole, peranKlaster, klasterDariId, isDocName } from '../inti/izin.js';
import { uid, nowIso } from '../inti/format.js';
import { isKartuId, peranKartu, cekPindah, gantiStatus, bacaChecklist, tulisChecklist } from '../inti/kartu.js';
import { KOLOM_KARTU, KOLOM_RPK } from '../inti/ops.js';
import { TIPE_CATATAN, isArahanKlaster } from '../inti/arahan.js';
import { indikatorDari } from '../fitur/kinerja/hitung.js';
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

const DEMO_KEY = 'demo-db-pkp3'; // pkp2: data demo berisi kartu kegiatan

async function sha(s) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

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
    const boards = db.boards.filter(b => b.arsip !== 'ya' && boardRole(me, b.id, db.members));
    const ids = new Set(boards.map(b => b.id));
    const kartuTampil = new Set(db.cards.filter(c => ids.has(c.board_id) && c.arsip !== 'ya').map(c => c.id));
    const lihat = id => { if (isKartuId(id)) return kartuTampil.has(id); const k = klasterDariId(id); return !!k && !!peranKlaster(me, k, db.boards, db.members); };
    const res = {
      users: db.users.map(u => this.pub(u, me.peran === 'admin')),
      boards,
      members: db.members.filter(m => ids.has(m.board_id)),
      serverTime: this.reqTime || nowIso(),
      fitur: 'pkp1',
      kartu: 'k1',
      delta: false,
    };
    let baru = () => true;
    if (since) {
      const s = new Date(new Date(since).getTime() - 120000).toISOString();
      res.delta = true;
      baru = r => (r.diubah || r.waktu) > s;
    }
    res.indikator = db.indikator.filter(r => lihat(r.id) && baru(r));
    res.verifikasi = db.verifikasi.filter(r => lihat(r.id) && baru(r));
    res.profil = db.profil;
    res.notes = db.notes.filter(n => lihat(n.kartu_id) && baru(n));
    res.bukti = db.bukti.filter(b => lihat(b.kartu_id) && baru(b) && (since || b.arsip !== 'ya'));
    // kartu yang diarsipkan / tidak lagi terlihat dikirim sebagai penanda hapus pada sinkron sebagian
    res.cards = db.cards.filter(c => (since ? baru(c) : kartuTampil.has(c.id))).map(c => (kartuTampil.has(c.id) ? c : { id: c.id, _hapus: 'ya' }));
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

  // Aturan izin & pemeriksaan sama dengan Code.gs.
  async applyOp(db, me, op) {
    const d = op.data || {};
    const E = (m, c = 'invalid') => { throw new ApiError(m, c); };
    const peran = id => {
      if (!isKartuId(id)) return peranKlaster(me, klasterDariId(id), db.boards, db.members);
      const c = db.cards.find(x => x.id === id && x.arsip !== 'ya');
      return c ? boardRole(me, c.board_id, db.members) : null;
    };
    const catat = id => {
      if (d._log && !db.notes.some(n => n.id === d._log.id)) db.notes.push({ id: d._log.id, kartu_id: id, user_id: me.id, tipe: 'aktivitas', isi: String(d._log.isi || '').slice(0, 500), waktu: nowIso() });
    };
    const kartu = () => db.cards.find(x => x.id === d.id) || E('Kegiatan tidak ditemukan');
    const tandai = c => { c.diubah = nowIso(); c.diubah_oleh = me.id; };
    const isi = p => p === 'admin' || p === 'anggota';
    const simpan = (list, f) => {
      let row = list.find(x => x.id === d.id);
      if (!row) list.push(row = { id: d.id });
      for (const [k, v] of Object.entries(f)) row[k] = String(v ?? '');
      row.diubah = nowIso(); row.diubah_oleh = me.id;
      return row;
    };
    if (op.type === 'ind.save') {
      const x = indikatorDari(d.id) || E('Indikator tidak ditemukan');
      const p = peran(d.id);
      if (!isi(p)) E('Tidak punya izin mengisi klaster ini', 'denied');
      for (const [k, v] of Object.entries(d.f || {})) {
        if (k === 'keterangan') continue;
        if (!/^(sasaran|target|b([1-9]|1[0-2]))$/.test(k)) E(`Kolom tidak dikenal: ${k}`);
        if ((k === 'sasaran' || k === 'target') && p !== 'admin') E('Sasaran dan target hanya diisi admin klaster', 'denied');
        if (x.it.s === 1 ? !['', '0', '4', '7', '10'].includes(String(v)) : v !== '' && !/^\d{1,9}(\.\d{1,6})?$/.test(v)) E('Isian tidak sah');
      }
      simpan(db.indikator, d.f);
      catat(d.id);
    } else if (op.type === 'card.save') {
      // sama dengan saveCard_ di Code.gs: membuat & mengubah isi kartu hanya koordinator klaster / admin utama
      let c = db.cards.find(x => x.id === d.id);
      if (!c) {
        if (!isKartuId(d.id)) E('ID kegiatan tidak sah');
        if (!db.boards.some(b => b.id === d.board_id)) E('Klaster tidak ditemukan');
        if (boardRole(me, d.board_id, db.members) !== 'admin') E('Kegiatan baru dibuat koordinator klaster', 'denied');
        db.cards.push(c = { id: d.id, board_id: d.board_id, status: 'belum', dibuat: nowIso(), dibuat_oleh: me.id });
      } else if (boardRole(me, c.board_id, db.members) !== 'admin') E('Isi kegiatan diubah koordinator klaster', 'denied');
      for (const k of KOLOM_KARTU) if (d.f && d.f[k] !== undefined) c[k] = String(d.f[k] ?? '');
      if (!String(c.judul || '').trim()) E('Judul kegiatan wajib diisi');
      if (c.pj_id && !db.users.some(u => u.id === c.pj_id)) E('Penanggung jawab tidak dikenal');
      const ind = String(c.indikator || '').split(',').filter(Boolean);
      if (ind.length > 10) E('Maksimal 10 indikator per kegiatan');
      if (ind.some(x => !indikatorDari(x.trim()))) E('Indikator tidak dikenal');
      if (c.tgl_target) c.periode = c.tgl_target.slice(0, 7);
      tandai(c); catat(c.id);
    } else if (op.type === 'card.impor') {
      // sama dengan imporCard_ di Code.gs: kegiatan baru berstatus Rencana, tenggat akhir bulan; yang sudah ada hanya isian RPK-nya
      const m = /^k_rpk_(20\d{2})(0[1-9]|1[0-2])_\w{1,40}$/.exec(String(d.id || '')) || E('ID kegiatan RPK tidak sah');
      let c = db.cards.find(x => x.id === d.id);
      if (!c) {
        if (!db.boards.some(b => b.id === d.board_id)) E('Klaster tidak ditemukan');
        if (boardRole(me, d.board_id, db.members) !== 'admin') E('Impor RPK dilakukan koordinator klaster', 'denied');
        const akhir = new Date(Date.UTC(Number(m[1]), Number(m[2]), 0)).getUTCDate();
        db.cards.push(c = { id: d.id, board_id: d.board_id, periode: `${m[1]}-${m[2]}`, tgl_target: `${m[1]}-${m[2]}-${akhir}`, status: 'belum', urutan: String(d.urutan || ''), dibuat: nowIso(), dibuat_oleh: me.id });
      } else if (boardRole(me, c.board_id, db.members) !== 'admin') E('Impor RPK dilakukan koordinator klaster', 'denied');
      for (const k of KOLOM_RPK) if (d.f && d.f[k] !== undefined) c[k] = String(d.f[k] ?? '');
      if (!String(c.judul || '').trim()) E('Judul kegiatan wajib diisi');
      tandai(c);
    } else if (op.type === 'card.status') {
      const c = kartu();
      const p = peranKartu(me, c, db.members);
      const galat = cekPindah(p, c, d.ke, { alasan: d.alasan, jumlahBukti: db.bukti.filter(b => b.kartu_id === c.id && b.arsip !== 'ya').length });
      if (galat) E(galat, p ? 'invalid' : 'denied');
      gantiStatus(c, d.ke);
      if (d.urutan !== undefined) c.urutan = String(d.urutan);
      tandai(c); catat(c.id);
    } else if (op.type === 'card.cek') {
      const c = kartu();
      const p = peranKartu(me, c, db.members);
      if (p !== 'admin' && p !== 'pj') E('Checklist dicentang penanggung jawab atau koordinator', 'denied');
      const list = bacaChecklist(c.checklist);
      const item = list.find(x => x.id === d.item) || E('Langkah checklist tidak ditemukan');
      item.ok = !!d.ok; c.checklist = tulisChecklist(list);
      tandai(c); catat(c.id);
    } else if (op.type === 'verif.save') {
      if (peran(d.id) !== 'admin') E('Verifikasi hanya diisi admin klaster', 'denied');
      simpan(db.verifikasi, d.f);
    } else if (op.type === 'profil.save') {
      if (me.peran !== 'admin') E('Identitas puskesmas hanya diubah admin utama', 'denied');
      simpan(db.profil, d.f);
    } else if (op.type === 'note.add') {
      if (db.notes.some(n => n.id === d.id)) return;
      const p = peran(d.kartu_id), tipe = d.tipe || 'komentar', isi = String(d.isi || '').trim();
      if (!p) E('Tidak punya izin', 'denied');
      if (!isi) E('Catatan kosong');
      if (!TIPE_CATATAN.includes(tipe)) E('Jenis catatan tidak dikenal');
      if (tipe === 'arahan' && p !== 'admin') E('Arahan hanya dari koordinator klaster atau Kepala Puskesmas', 'denied');
      if (isArahanKlaster(d.kartu_id) && tipe === 'komentar') E('Ruang arahan klaster hanya untuk arahan');
      if (tipe === 'dibaca') {
        const ar = db.notes.find(n => n.id === isi);
        if (!ar || ar.tipe !== 'arahan' || ar.kartu_id !== d.kartu_id) E('Arahan tidak ditemukan');
        if (ar.user_id === me.id || db.notes.some(n => n.tipe === 'dibaca' && n.isi === isi && n.user_id === me.id)) return;
      }
      db.notes.push({ id: d.id, kartu_id: d.kartu_id, user_id: me.id, tipe, isi: isi.slice(0, 5000), waktu: nowIso() });
    } else if (op.type === 'bukti.add') {
      if (db.bukti.some(b => b.id === d.id)) return;
      if (isArahanKlaster(d.kartu_id)) E('Ruang arahan klaster tidak menerima berkas');
      if (!isi(peran(d.kartu_id))) E('Tidak punya izin mengunggah bukti', 'denied');
      if (!/^image\//.test(d.mime || 'image/jpeg') && peran(d.kartu_id) !== 'admin') E('Dokumen final hanya bisa diunggah admin klaster', 'denied');
      const fid = uid('f'), tid = uid('f');
      await files.set(`demo:${fid}`, { mime: d.mime, data: d.full });
      if (d.thumb) await files.set(`demo:${tid}`, { mime: 'image/jpeg', data: d.thumb });
      db.bukti.push({ id: d.id, kartu_id: d.kartu_id, user_id: me.id, file_id: fid, thumb_id: d.thumb ? tid : '',
        nama: d.nama, keterangan: d.keterangan || '', waktu: nowIso(), arsip: '', diubah: nowIso(),
        ukuran: String(Math.floor(String(d.full || '').replace(/=+$/, '').length * 3 / 4)) });
    } else if (op.type === 'bukti.del') {
      const b = db.bukti.find(x => x.id === d.id);
      if (!b) return;
      if (!isi(peran(b.kartu_id))) E('Tidak punya izin', 'denied');
      if (isDocName(b.nama) && peran(b.kartu_id) !== 'admin') E('Dokumen final hanya bisa dihapus admin klaster', 'denied');
      b.arsip = 'ya';
      b.diubah = nowIso();
    } else E('Operasi tidak dikenal');
  }
}
