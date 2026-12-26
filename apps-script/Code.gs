/**
 * Monitoring Kinerja Digital Puskesmas — backend Google Apps Script.
 * Database: Google Sheets (satu tab per tabel). Foto bukti: folder Google Drive (privat).
 *
 * Pemasangan singkat (lihat PANDUAN.md):
 *   1. Buat Google Sheet baru → Ekstensi → Apps Script → tempel file ini (dan appsscript.json).
 *   2. Jalankan fungsi setup() sekali. PIN admin pertama tampil di "Log eksekusi".
 *   3. Terapkan → Deployment baru → Aplikasi web; Jalankan sebagai: Saya; Akses: Siapa saja.
 *   4. Salin URL /exec ke config.js di aplikasi web.
 */

var MAX_USERS = 50;
var SESSION_DAYS = 30;
var TZ = 'Asia/Jakarta';

var SCHEMA = {
  Pengguna: ['id', 'nama', 'email', 'jabatan', 'peran', 'pin_hash', 'salt', 'aktif', 'dibuat', 'diubah'],
  Papan: ['id', 'nama', 'deskripsi', 'warna', 'urutan', 'arsip', 'dibuat', 'diubah'],
  Anggota: ['id', 'board_id', 'user_id', 'peran', 'diubah'],
  // Penilaian Kinerja Puskesmas (PKP). Satu baris per indikator per tahun; id 'p_<tahun>_<klaster>_<baris Excel>'.
  Indikator: ['id', 'tahun', 'klaster', 'baris', 'sasaran', 'target', 'b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'b7', 'b8',
    'b9', 'b10', 'b11', 'b12', 'keterangan', 'diubah_oleh', 'diubah'],
  // Lembar verifikasi; id 'v_<tahun>_<periode>_<kode>'.
  Verifikasi: ['id', 'tahun', 'periode', 'kode', 'klaster', 'analisa', 'kesimpulan', 'rtl', 'target_selesai', 'diubah_oleh', 'diubah'],
  // Identitas puskesmas per tahun; id 'f_<tahun>'. tipe: 1 rawat inap, 2 non rawat inap.
  Profil: ['id', 'tahun', 'puskesmas', 'kecamatan', 'kabupaten', 'tipe', 'diubah_oleh', 'diubah'],
  // kartu_id = id indikator (nama kolom dipertahankan dari versi RPK)
  Catatan: ['id', 'kartu_id', 'user_id', 'tipe', 'isi', 'waktu'],
  Bukti: ['id', 'kartu_id', 'user_id', 'file_id', 'thumb_id', 'nama', 'keterangan', 'waktu', 'arsip', 'diubah',
    'ukuran'], // byte berkas asli (Des 2026, kolom di belakang)
  Sesi: ['token_hash', 'user_id', 'dibuat', 'kedaluwarsa']
};

// Rentang baris Excel per klaster, untuk memeriksa id indikator dari aplikasi.
var BARIS_KLASTER = { 1: [13, 147], 2: [14, 98], 3: [102, 166], 4: [170, 208], 5: [211, 237] };
var PERIODE_VERIF = ['t1', 't2', 's1', 't3', 't4', 's2', 'th'];
var VERIF_FIELDS = ['analisa', 'kesimpulan', 'rtl', 'target_selesai'];
var MAX_FILE_MB = 10;
function isDocMime_(m) { return !/^image\//.test(String(m || '')); }
function isDocName_(n) { return /\.(pdf|docx|xlsx)$/i.test(String(n || '')); }
var FILE_EXT_ = {
  'image/jpeg': '.jpg', 'image/png': '.png', 'application/pdf': '.pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx'
};
var ROLES = ['admin', 'anggota', 'pengamat'];

/* ============================ Entry points ============================ */

function doGet() {
  return json_({ ok: true, app: 'monitoring-kinerja', versi: 'pkp1', waktu: now_() });
}

function doPost(e) {
  MEMO_ = {}; // selalu baca data terbaru di setiap permintaan
  REQ_TIME_ = now_(); // dicatat sebelum membaca data; dipakai klien sebagai titik sinkron berikutnya
  var req;
  try {
    req = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ ok: false, error: 'Permintaan tidak valid', code: 'invalid' });
  }
  try {
    var res = route_(req);
    res.ok = true;
    return json_(res);
  } catch (err) {
    var code = err.code || 'error';
    if (code === 'error') console.error(err && err.stack || err);
    return json_({ ok: false, error: String(err.message || err), code: code });
  }
}

function route_(req) {
  var action = req.action;
  if (action === 'login') return login_(req.email, req.pin);
  var me = auth_(req.token);
  switch (action) {
    case 'logout': return logout_(req.token);
    case 'data': return { me: publicUser_(me, true), data: dataFor_(me, req.since) };
    case 'sync': return sync_(me, req.ops || [], req.since);
    case 'file': return getFile_(me, req.id, req.size);
    case 'changePin': return changePin_(me, req.lama, req.baru);
    case 'saveUser': return saveUser_(me, req.user);
    case 'saveBoard': return saveBoard_(me, req.board);
    case 'setMember': return setMember_(me, req.board_id, req.user_id, req.peran);
    default: throw err_('Aksi tidak dikenal: ' + action, 'invalid');
  }
}

/* ============================ Setup ============================ */

/** Jalankan sekali dari editor Apps Script. */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Buka Apps Script dari menu Ekstensi di Google Sheet, lalu jalankan lagi.');
  var props = PropertiesService.getScriptProperties();
  props.setProperty('SPREADSHEET_ID', ss.getId());

  Object.keys(SCHEMA).forEach(function (name) {
    var sh = ss.getSheetByName(name) || ss.insertSheet(name);
    var h = SCHEMA[name];
    if (sh.getMaxColumns() < h.length) sh.insertColumnsAfter(sh.getMaxColumns(), h.length - sh.getMaxColumns());
    sh.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold').setBackground('#e8eefc');
    sh.setFrozenRows(1);
    // Semua sel sebagai teks polos supaya tanggal "2025-01-15" tidak diubah otomatis.
    sh.getRange(1, 1, sh.getMaxRows(), h.length).setNumberFormat('@');
  });
  var def = ss.getSheetByName('Sheet1') || ss.getSheetByName('Lembar1');
  if (def && ss.getSheets().length > 1 && def.getLastRow() === 0) ss.deleteSheet(def);

  if (!props.getProperty('FOLDER_ID')) {
    var folder = DriveApp.createFolder('Monitoring Kinerja - Bukti Kegiatan');
    props.setProperty('FOLDER_ID', folder.getId());
  }

  var boards = table_('Papan');
  if (boards.rows.length === 0) {
    var seed = [
      ['Klaster 1 - Manajemen', 'Manajemen inti, SDM, mutu, pemberdayaan masyarakat', '#00753B'],
      ['Klaster 2 - Ibu dan Anak', 'KIA, gizi, imunisasi, kesehatan remaja', '#db2777'],
      ['Klaster 3 - Usia Dewasa dan Lansia', 'PTM, lansia, KB, promkes, kesehatan kerja', '#0e7490'],
      ['Klaster 4 - Penanggulangan Penyakit Menular', 'Surveilans, TB, HIV, kesehatan lingkungan', '#ea580c'],
      ['Klaster 5 - Lintas Klaster', 'Farmasi, laboratorium, gawat darurat, rawat inap', '#7c3aed']
    ];
    seed.forEach(function (s, i) {
      upsert_('Papan', { id: newId_('b'), nama: s[0], deskripsi: s[1], warna: s[2], urutan: String(i + 1),
        arsip: '', dibuat: now_(), diubah: now_() });
    });
  }

  var users = table_('Pengguna');
  if (users.rows.length === 0) {
    var email = (Session.getEffectiveUser().getEmail() || 'admin@contoh.id').toLowerCase();
    var pin = String(Math.floor(100000 + Math.random() * 900000));
    var salt = Utilities.getUuid();
    upsert_('Pengguna', { id: newId_('u'), nama: 'Kepala Puskesmas', email: email, jabatan: 'Kepala Puskesmas',
      peran: 'admin', pin_hash: hash_(salt + pin), salt: salt, aktif: 'ya', dibuat: now_(), diubah: now_() });
    Logger.log('Admin pertama dibuat. Email: ' + email + '  PIN: ' + pin + '  (ganti PIN setelah masuk)');
  } else {
    Logger.log('Pengguna sudah ada; setup tidak membuat admin baru.');
  }
  Logger.log('Setup selesai. Sekarang: Terapkan → Deployment baru → Aplikasi web.');
}

/**
 * Buat satu akun Admin Klaster untuk setiap klaster (jalankan sekali dari editor; aman dijalankan ulang).
 * Peran umum: Anggota; di klasternya sendiri: Admin. Jadi ia hanya bisa melihat & mengelola klaster itu.
 * Nama & email sementara — ganti di aplikasi (menu ⋮ → Pengguna). PIN awal tampil di "Log eksekusi".
 */
function buatAdminKlaster() {
  var boards = table_('Papan').rows.filter(function (b) { return b.arsip !== 'ya'; })
    .sort(function (a, b) { return Number(a.urutan || 0) - Number(b.urutan || 0); });
  var lines = [];
  withLock_(function () {
    boards.forEach(function (b, i) {
      var m = String(b.nama).match(/klaster\s*(\d+)/i);
      var no = m ? m[1] : String(i + 1);
      var email = 'admin.klaster' + no + '@ganti.email';
      var users = table_('Pengguna').rows;
      var u = users.filter(function (r) { return r.email === email; })[0];
      var pin = '';
      if (!u) {
        if (users.filter(function (r) { return r.aktif === 'ya'; }).length >= MAX_USERS) throw new Error('Batas ' + MAX_USERS + ' pengguna aktif tercapai');
        pin = String(Math.floor(100000 + Math.random() * 900000));
        var salt = Utilities.getUuid();
        u = { id: newId_('u'), nama: 'Admin Klaster ' + no + ' (ganti nama PIC)', email: email, jabatan: 'Admin ' + b.nama,
          peran: 'anggota', pin_hash: hash_(salt + pin), salt: salt, aktif: 'ya', dibuat: now_(), diubah: now_() };
        upsert_('Pengguna', u);
      }
      var t = table_('Anggota');
      var mem = t.rows.filter(function (r) { return r.board_id === b.id && r.user_id === u.id; })[0];
      if (!mem) upsert_('Anggota', { id: newId_('m'), board_id: b.id, user_id: u.id, peran: 'admin', diubah: now_() });
      else if (mem.peran !== 'admin') { mem.peran = 'admin'; mem.diubah = now_(); upsert_('Anggota', mem); }
      lines.push(b.nama + '  |  ' + email + '  |  PIN: ' + (pin || '(akun sudah ada, PIN tidak diubah)'));
    });
  });
  Logger.log('Akun Admin Klaster:\n' + lines.join('\n') +
    '\n\nGanti nama & email di aplikasi: menu ⋮ → Pengguna. Bagikan PIN ke masing-masing PIC dan minta mereka mengganti PIN.');
}

/**
 * HAPUS DATA RPK LAMA (jalankan sekali dari editor, setelah versi PKP dipasang). Aman dijalankan ulang bila terhenti.
 * Dihapus: tab Kartu, catatan & bukti milik kegiatan RPK; berkas buktinya masuk Sampah Drive (hilang permanen setelah 30 hari).
 * Tidak disentuh: Pengguna, Papan, Anggota, Sesi, dan semua data PKP beserta catatan & buktinya.
 */
function hapusDataRPK() {
  var milikPkp = function (r) { return !!indikatorId_(r.kartu_id); };
  var berkas = 0, gagal = 0;
  table_('Bukti').rows.forEach(function (b) {
    if (milikPkp(b)) return;
    [b.file_id, b.thumb_id].forEach(function (id) {
      if (!id) return;
      try { var f = DriveApp.getFileById(id); if (!f.isTrashed()) { f.setTrashed(true); berkas++; } } catch (e) { gagal++; }
    });
  });
  var hasil = {};
  withLock_(function () {
    ['Bukti', 'Catatan'].forEach(function (name) {
      var t = table_(name);
      var sisa = t.rows.filter(milikPkp);
      hasil[name] = t.rows.length - sisa.length;
      if (!hasil[name]) return;
      // tulis dulu yang dipertahankan, baru bersihkan sisanya: bila terhenti di tengah, data PKP tidak hilang
      if (sisa.length) t.sh.getRange(2, 1, sisa.length, t.h.length).setValues(sisa.map(function (r) { return t.h.map(function (k) { return cell_(r[k]); }); }));
      t.sh.getRange(2 + sisa.length, 1, hasil[name], t.h.length).clearContent();
      invalidate_(name);
    });
    var kartu = ss_().getSheetByName('Kartu');
    hasil.Kartu = kartu ? Math.max(0, kartu.getLastRow() - 1) : 0;
    if (kartu) ss_().deleteSheet(kartu);
    PropertiesService.getScriptProperties().deleteProperty('COLS_Kartu');
  });
  Logger.log('Data RPK dihapus: ' + hasil.Kartu + ' kegiatan, ' + hasil.Catatan + ' catatan, ' + hasil.Bukti + ' bukti (' +
    berkas + ' berkas masuk Sampah Drive' + (gagal ? ', ' + gagal + ' berkas tidak ditemukan/tidak bisa dibuka' : '') + ').');
}

/** Darurat: setel ulang PIN admin dari editor. Ubah email di bawah, jalankan, lihat log. */
function resetPinAdmin() {
  var email = Session.getEffectiveUser().getEmail().toLowerCase();
  var t = table_('Pengguna');
  var u = t.rows.filter(function (r) { return r.email === email; })[0];
  if (!u) throw new Error('Pengguna dengan email ' + email + ' tidak ada.');
  var pin = String(Math.floor(100000 + Math.random() * 900000));
  u.salt = Utilities.getUuid();
  u.pin_hash = hash_(u.salt + pin);
  u.aktif = 'ya';
  u.diubah = now_();
  upsert_('Pengguna', u);
  Logger.log('PIN baru untuk ' + email + ': ' + pin);
}

/* ============================ Auth ============================ */

function login_(email, pin) {
  email = String(email || '').trim().toLowerCase();
  pin = String(pin || '').trim();
  if (!email || !pin) throw err_('Email dan PIN wajib diisi', 'invalid');
  var cache = CacheService.getScriptCache();
  var failKey = 'fail:' + email;
  var fails = Number(cache.get(failKey) || 0);
  if (fails >= 5) throw err_('Terlalu banyak percobaan. Coba lagi 15 menit lagi.', 'locked');

  var u = table_('Pengguna').rows.filter(function (r) { return r.email === email; })[0];
  if (!u || u.aktif !== 'ya' || hash_(u.salt + pin) !== u.pin_hash) {
    cache.put(failKey, String(fails + 1), 900);
    throw err_('Email atau PIN salah', 'auth_failed');
  }
  cache.remove(failKey);
  var token = Utilities.getUuid() + Utilities.getUuid();
  var exp = new Date(Date.now() + SESSION_DAYS * 864e5).toISOString();
  withLock_(function () {
    sheet_('Sesi').appendRow([hash_(token), u.id, now_(), exp].map(cell_));
  });
  return { token: token, me: publicUser_(u, true), data: dataFor_(u) };
}

function logout_(token) {
  var h = hash_(token);
  CacheService.getScriptCache().remove('s:' + h);
  withLock_(function () {
    var t = table_('Sesi');
    for (var i = t.rows.length - 1; i >= 0; i--) {
      if (t.rows[i].token_hash === h) t.sh.deleteRow(i + 2);
    }
  });
  return {};
}

function auth_(token) {
  if (!token) throw err_('Silakan masuk', 'auth');
  var h = hash_(token);
  var cache = CacheService.getScriptCache();
  var uid = cache.get('s:' + h);
  if (!uid) {
    var s = table_('Sesi').rows.filter(function (r) { return r.token_hash === h; })[0];
    if (!s || s.kedaluwarsa < now_()) throw err_('Sesi berakhir, silakan masuk lagi', 'auth');
    uid = s.user_id;
    cache.put('s:' + h, uid, 600);
  }
  var u = byId_('Pengguna', uid);
  if (!u || u.aktif !== 'ya') throw err_('Akun tidak aktif', 'auth');
  return u;
}

function changePin_(me, lama, baru) {
  baru = String(baru || '');
  if (hash_(me.salt + String(lama || '')) !== me.pin_hash) throw err_('PIN lama salah', 'invalid');
  if (!/^\d{6}$/.test(baru)) throw err_('PIN baru harus 6 angka', 'invalid');
  withLock_(function () {
    me.salt = Utilities.getUuid();
    me.pin_hash = hash_(me.salt + baru);
    me.diubah = now_();
    upsert_('Pengguna', me);
  });
  return {};
}

/* ============================ Permissions ============================ */

function boardRole_(me, boardId) {
  if (me.peran === 'admin') return 'admin';
  var m = table_('Anggota').rows.filter(function (r) {
    return r.board_id === boardId && r.user_id === me.id;
  })[0];
  if (!m) return null;
  if (me.peran === 'pengamat') return 'pengamat';
  return m.peran;
}
function canView_(me, boardId) { return !!boardRole_(me, boardId); }

/** Uraikan id indikator; null bila bukan id indikator yang sah. */
function indikatorId_(id) {
  var m = /^p_(20\d{2})_([1-5])_(\d{3})$/.exec(String(id || ''));
  if (!m) return null;
  var r = BARIS_KLASTER[m[2]], n = Number(m[3]);
  return n >= r[0] && n <= r[1] ? { tahun: m[1], klaster: m[2], baris: String(n) } : null;
}
/** Papan sebuah klaster: dari angka di namanya ("Klaster 2 - ..."), cadangannya kolom urutan. */
function klasterPapan_(b) {
  var m = /klaster\s*([1-5])(?!\d)/i.exec(b.nama || '');
  return m ? m[1] : String(b.urutan || '');
}
function papanKlaster_(klaster) {
  var list = table_('Papan').rows.filter(function (b) { return b.arsip !== 'ya' && klasterPapan_(b) === String(klaster); });
  return list[0] || null;
}
function peranKlaster_(me, klaster) {
  if (me.peran === 'admin') return 'admin';
  var b = papanKlaster_(klaster);
  return b ? boardRole_(me, b.id) : null;
}
function bolehIsi_(me, klaster) { var r = peranKlaster_(me, klaster); return r === 'admin' || r === 'anggota'; }
/** Indikator tempat catatan/bukti menempel; galat bila id tidak sah. */
function induk_(id) {
  var x = indikatorId_(id);
  if (!x) throw err_('Indikator tidak ditemukan', 'invalid');
  return x;
}

/* ============================ Data ============================ */

/**
 * Data untuk klien. Tanpa `since`: semua data (dipakai saat login/muat penuh).
 * Dengan `since`: hanya kartu/catatan/bukti yang berubah sejak itu (hemat kuota HP).
 * Pengguna, papan, dan anggota selalu dikirim utuh karena jumlahnya kecil.
 */
function dataFor_(me, since) {
  var boards = table_('Papan').rows.filter(function (b) { return b.arsip !== 'ya' && canView_(me, b.id); });
  var ids = {};
  boards.forEach(function (b) { ids[b.id] = true; });
  var kl = {};
  ['1', '2', '3', '4', '5'].forEach(function (k) { if (peranKlaster_(me, k)) kl[k] = true; });
  var lihat = function (id) { var x = indikatorId_(id); return !!x && !!kl[x.klaster]; };
  var res = {
    users: table_('Pengguna').rows.map(function (u) { return publicUser_(u, me.peran === 'admin'); }),
    boards: boards,
    members: table_('Anggota').rows.filter(function (m) { return ids[m.board_id]; }),
    serverTime: REQ_TIME_ || now_(),
    fitur: 'pkp1',
    cards: [], // aplikasi versi RPK yang belum diperbarui mengharapkan daftar ini
    delta: false
  };
  var baru = function () { return true; };
  if (since) {
    // mundur 2 menit agar perubahan yang tersimpan bersamaan tidak terlewat (dikirim ulang tidak masalah)
    var s = new Date(new Date(since).getTime() - 120000).toISOString();
    res.delta = true;
    baru = function (r) { return (r.diubah || r.waktu) > s; };
  }
  res.indikator = table_('Indikator').rows.filter(function (r) { return lihat(r.id) && baru(r); });
  res.verifikasi = table_('Verifikasi').rows.filter(function (r) { return kl[r.klaster] && baru(r); });
  res.profil = table_('Profil').rows;
  res.notes = table_('Catatan').rows.filter(function (n) { return lihat(n.kartu_id) && baru(n); });
  res.bukti = table_('Bukti').rows.filter(function (b) { return lihat(b.kartu_id) && baru(b) && (since || b.arsip !== 'ya'); });
  return res;
}

function publicUser_(u, withEmail) {
  var o = { id: u.id, nama: u.nama, jabatan: u.jabatan, peran: u.peran, aktif: u.aktif };
  if (withEmail) o.email = u.email;
  return o;
}

/* ============================ Sync (operasi PKP) ============================ */

function sync_(me, ops, since) {
  var results = [];
  // 1) Berkas foto/PDF disimpan ke Drive DI LUAR antrean, jadi unggahan dari banyak HP berjalan bersamaan.
  var prepared = {};
  ops.forEach(function (op) {
    if (op.type !== 'bukti.add') return;
    try { prepared[op.opId] = prepareBukti_(me, op.data || {}); } catch (e) {
      // gangguan Drive yang tak terduga dianggap sementara: aplikasi akan mengirim ulang
      prepared[op.opId] = { error: e.code ? e : err_('Gagal menyimpan berkas ke Drive, dicoba lagi otomatis', 'busy') };
    }
  });
  // 2) Pencatatan ke Sheet tetap antre (singkat), supaya baris tidak saling menimpa.
  withLock_(function () {
    ops.forEach(function (op) {
      try {
        var p = prepared[op.opId];
        if (p && p.error) throw p.error;
        if (op.type === 'bukti.add') saveBuktiRow_(me, op.data || {}, p);
        else applyOp_(me, op);
        results.push({ opId: op.opId, ok: true });
      } catch (e) {
        results.push({ opId: op.opId, ok: false, error: String(e.message || e), code: e.code || 'error' });
      }
    });
  });
  return { results: results, me: publicUser_(me, true), data: dataFor_(me, since) };
}

function applyOp_(me, op) {
  var d = op.data || {};
  switch (op.type) {
    case 'ind.save': return saveIndikator_(me, d);
    case 'verif.save': return saveVerifikasi_(me, d);
    case 'profil.save': return saveProfil_(me, d);
    case 'note.add': return addNote_(me, d);
    case 'bukti.add': return saveBuktiRow_(me, d, prepareBukti_(me, d));
    case 'bukti.del': return delBukti_(me, d);
    default: throw err_('Operasi tidak dikenal', 'invalid');
  }
}

/** Simpan sebagian isian indikator. Hanya kolom yang dikirim yang berubah, jadi dua orang bisa mengisi bulan berbeda bersamaan. */
function saveIndikator_(me, d) {
  var x = induk_(d.id);
  var peran = peranKlaster_(me, x.klaster);
  if (peran !== 'admin' && peran !== 'anggota') throw err_('Tidak punya izin mengisi klaster ini', 'denied');
  var f = d.f || {}, bersih = {};
  Object.keys(f).forEach(function (k) {
    var v = f[k] === null || f[k] === undefined ? '' : String(f[k]).trim();
    if (k === 'keterangan') { bersih[k] = v.slice(0, 1000); return; }
    if (!/^(sasaran|target|b([1-9]|1[0-2]))$/.test(k)) throw err_('Kolom tidak dikenal: ' + k, 'invalid');
    if ((k === 'sasaran' || k === 'target') && peran !== 'admin') throw err_('Sasaran dan target hanya diisi admin klaster', 'denied');
    if (x.klaster === '1') {
      if (k === 'sasaran' || k === 'target') throw err_('Klaster 1 tidak memakai sasaran/target', 'invalid');
      if (['', '0', '4', '7', '10'].indexOf(v) < 0) throw err_('Nilai Klaster 1 hanya boleh 0, 4, 7, atau 10', 'invalid');
    } else if (v !== '' && !/^\d{1,9}(\.\d{1,6})?$/.test(v)) throw err_('Isian harus berupa angka', 'invalid');
    if (x.klaster === '5' && x.baris === '234' && k !== 'target' && ['', '0', '1'].indexOf(v) < 0) throw err_('Isi 1 (ada) atau 0 (tidak)', 'invalid');
    bersih[k] = v;
  });
  if (!Object.keys(bersih).length) throw err_('Tidak ada isian', 'invalid');
  var row = byId_('Indikator', d.id) || { id: d.id, tahun: x.tahun, klaster: x.klaster, baris: x.baris };
  Object.keys(bersih).forEach(function (k) { row[k] = bersih[k]; });
  row.diubah_oleh = me.id;
  row.diubah = now_();
  upsert_('Indikator', row);
  catatAktivitas_(me, d.id, d._log);
}

function catatAktivitas_(me, id, log) {
  if (!log || !log.id || byId_('Catatan', log.id)) return;
  upsert_('Catatan', { id: log.id, kartu_id: id, user_id: me.id, tipe: 'aktivitas', isi: String(log.isi || '').slice(0, 500), waktu: now_() });
}

/** Analisa, kesimpulan, RTL, target penyelesaian: hanya admin klaster / admin utama. */
function saveVerifikasi_(me, d) {
  var m = /^v_(20\d{2})_([a-z]\w)_([1-5](?:\.\d{1,2}){0,2})$/.exec(String(d.id || ''));
  if (!m || PERIODE_VERIF.indexOf(m[2]) < 0) throw err_('Lembar verifikasi tidak dikenal', 'invalid');
  var klaster = m[3].charAt(0);
  if (peranKlaster_(me, klaster) !== 'admin') throw err_('Verifikasi hanya diisi admin klaster', 'denied');
  var row = byId_('Verifikasi', d.id) || { id: d.id, tahun: m[1], periode: m[2], kode: m[3], klaster: klaster };
  VERIF_FIELDS.forEach(function (k) { if ((d.f || {})[k] !== undefined) row[k] = String(d.f[k] === null ? '' : d.f[k]).slice(0, 3000); });
  row.diubah_oleh = me.id;
  row.diubah = now_();
  upsert_('Verifikasi', row);
}

function saveProfil_(me, d) {
  if (me.peran !== 'admin') throw err_('Identitas puskesmas hanya diubah admin utama', 'denied');
  var m = /^f_(20\d{2})$/.exec(String(d.id || ''));
  if (!m) throw err_('Tahun tidak valid', 'invalid');
  var f = d.f || {};
  if (f.tipe !== undefined && ['1', '2'].indexOf(String(f.tipe)) < 0) throw err_('Tipe puskesmas harus 1 atau 2', 'invalid');
  var row = byId_('Profil', d.id) || { id: d.id, tahun: m[1], tipe: '1' };
  ['puskesmas', 'kecamatan', 'kabupaten', 'tipe'].forEach(function (k) { if (f[k] !== undefined) row[k] = String(f[k]).slice(0, 100); });
  row.diubah_oleh = me.id;
  row.diubah = now_();
  upsert_('Profil', row);
}

function addNote_(me, d) {
  if (byId_('Catatan', d.id)) return; // sudah tersimpan (operasi diulang)
  var x = induk_(d.kartu_id);
  if (!peranKlaster_(me, x.klaster)) throw err_('Tidak punya izin', 'denied');
  var isi = String(d.isi || '').trim();
  if (!isi) throw err_('Catatan kosong', 'invalid');
  upsert_('Catatan', { id: d.id, kartu_id: d.kartu_id, user_id: me.id, tipe: 'komentar',
    isi: isi.slice(0, 5000), waktu: now_() });
}

// Tahap 1 (tanpa antrean): periksa izin lalu simpan berkas ke Drive.
function prepareBukti_(me, d) {
  if (!d.id) throw err_('ID bukti kosong', 'invalid');
  if (byId_('Bukti', d.id)) return { skip: true }; // sudah tersimpan (kiriman ulang)
  var x = induk_(d.kartu_id);
  if (!bolehIsi_(me, x.klaster)) throw err_('Tidak punya izin mengunggah bukti', 'denied');
  if (!d.full) throw err_('Berkas kosong', 'invalid');
  var mime = d.mime || 'image/jpeg';
  var ext = FILE_EXT_[mime];
  if (!ext) throw err_('Jenis berkas tidak didukung (hanya foto, PDF, Word .docx, Excel .xlsx)', 'invalid');
  // Kebijakan: dokumen final (PDF/Word/Excel) hanya diunggah admin klaster / admin utama; foto boleh semua anggota.
  if (isDocMime_(mime) && peranKlaster_(me, x.klaster) !== 'admin') throw err_('Dokumen final hanya bisa diunggah admin klaster', 'denied');
  // base64 ≈ 4/3 ukuran asli; batas 10 MB per berkas
  if (String(d.full).length > Math.ceil(MAX_FILE_MB * 1048576 / 3) * 4 + 8) throw err_('Berkas lebih dari ' + MAX_FILE_MB + ' MB', 'invalid');
  var folder = periodFolder_('PKP ' + x.tahun + ' - Klaster ' + x.klaster);
  var judul = String(d.judul || 'indikator').slice(0, 200);
  var base = safeName_(judul.slice(0, 40)) + '_' + d.id;
  var bytes = Utilities.base64Decode(d.full);
  var f = folder.createFile(Utilities.newBlob(bytes, mime, base + ext));
  f.setDescription('Bukti PKP ' + x.tahun + ': ' + judul);
  var thumbId = '';
  if (d.thumb) {
    thumbId = folder.createFile(Utilities.newBlob(Utilities.base64Decode(d.thumb), 'image/jpeg', base + '_kecil.jpg')).getId();
  }
  return { fileId: f.getId(), thumbId: thumbId, name: f.getName(), size: bytes.length };
}

// Tahap 2 (di dalam antrean): catat barisnya. Bila ternyata sudah tercatat oleh kiriman lain, berkas ganda dibuang.
function saveBuktiRow_(me, d, p) {
  if (!p || p.skip) return;
  if (byId_('Bukti', d.id)) {
    [p.fileId, p.thumbId].forEach(function (id) { if (id) try { DriveApp.getFileById(id).setTrashed(true); } catch (e) { /* abaikan */ } });
    return;
  }
  upsert_('Bukti', { id: d.id, kartu_id: d.kartu_id, user_id: me.id, file_id: p.fileId, thumb_id: p.thumbId,
    nama: String(d.nama || p.name).slice(0, 200), keterangan: String(d.keterangan || '').slice(0, 1000),
    waktu: now_(), arsip: '', diubah: now_(), ukuran: String(p.size || '') });
}

function delBukti_(me, d) {
  var b = byId_('Bukti', d.id);
  if (!b) return;
  var x = induk_(b.kartu_id);
  if (!bolehIsi_(me, x.klaster)) throw err_('Tidak punya izin', 'denied');
  if (isDocName_(b.nama) && peranKlaster_(me, x.klaster) !== 'admin') throw err_('Dokumen final hanya bisa dihapus admin klaster', 'denied');
  b.arsip = 'ya'; // berkas tetap di Drive, hanya disembunyikan
  b.diubah = now_();
  upsert_('Bukti', b);
}

function getFile_(me, id, size) {
  var b = byId_('Bukti', id);
  if (!b || b.arsip === 'ya') throw err_('Bukti tidak ditemukan', 'invalid');
  if (!peranKlaster_(me, induk_(b.kartu_id).klaster)) throw err_('Tidak punya izin', 'denied');
  var fid = size === 'thumb' && b.thumb_id ? b.thumb_id : b.file_id;
  var blob = DriveApp.getFileById(fid).getBlob();
  return { mime: blob.getContentType(), data: Utilities.base64Encode(blob.getBytes()) };
}

/* ============================ Admin ============================ */

function saveUser_(me, u) {
  if (me.peran !== 'admin') throw err_('Hanya admin', 'denied');
  u = u || {};
  var email = String(u.email || '').trim().toLowerCase();
  if (!email || email.indexOf('@') < 0) throw err_('Email tidak valid', 'invalid');
  if (!u.nama) throw err_('Nama wajib diisi', 'invalid');
  if (ROLES.indexOf(u.peran) < 0) throw err_('Peran tidak valid', 'invalid');
  var result;
  withLock_(function () {
    var t = table_('Pengguna');
    var dup = t.rows.filter(function (r) { return r.email === email && r.id !== u.id; })[0];
    if (dup) throw err_('Email sudah dipakai ' + dup.nama, 'invalid');
    var row = u.id ? byId_('Pengguna', u.id) : null;
    if (!row) {
      var active = t.rows.filter(function (r) { return r.aktif === 'ya'; }).length;
      if (active >= MAX_USERS) throw err_('Batas ' + MAX_USERS + ' pengguna aktif tercapai', 'invalid');
      if (!/^\d{6}$/.test(String(u.pin || ''))) throw err_('PIN awal harus 6 angka', 'invalid');
      row = { id: newId_('u'), dibuat: now_() };
    }
    if (row.id === me.id && (u.peran !== 'admin' || u.aktif !== 'ya')) {
      throw err_('Anda tidak bisa menurunkan peran atau menonaktifkan akun sendiri', 'invalid');
    }
    if (u.aktif === 'ya' && row.aktif !== 'ya' && row.pin_hash) {
      var act = t.rows.filter(function (r) { return r.aktif === 'ya'; }).length;
      if (act >= MAX_USERS) throw err_('Batas ' + MAX_USERS + ' pengguna aktif tercapai', 'invalid');
    }
    row.nama = String(u.nama).slice(0, 100);
    row.email = email;
    row.jabatan = String(u.jabatan || '').slice(0, 100);
    row.peran = u.peran;
    row.aktif = u.aktif === 'ya' ? 'ya' : 'tidak';
    if (u.pin) {
      if (!/^\d{6}$/.test(String(u.pin))) throw err_('PIN harus 6 angka', 'invalid');
      row.salt = Utilities.getUuid();
      row.pin_hash = hash_(row.salt + String(u.pin));
    }
    row.diubah = now_();
    upsert_('Pengguna', row);
    result = row;
  });
  return { user: publicUser_(result, true), data: dataFor_(me) };
}

function saveBoard_(me, b) {
  b = b || {};
  var isNew = !b.id || !byId_('Papan', b.id);
  if (isNew ? me.peran !== 'admin' : boardRole_(me, b.id) !== 'admin') throw err_('Tidak punya izin', 'denied');
  withLock_(function () {
    var row = isNew ? { id: newId_('b'), dibuat: now_(), urutan: String(table_('Papan').rows.length + 1) } : byId_('Papan', b.id);
    ['nama', 'deskripsi', 'warna', 'urutan', 'arsip'].forEach(function (f) {
      if (b[f] !== undefined) row[f] = String(b[f]);
    });
    if (!row.nama) throw err_('Nama papan wajib diisi', 'invalid');
    row.diubah = now_();
    upsert_('Papan', row);
  });
  return { data: dataFor_(me) };
}

function setMember_(me, boardId, userId, peran) {
  if (boardRole_(me, boardId) !== 'admin') throw err_('Hanya admin papan', 'denied');
  if (!byId_('Pengguna', userId)) throw err_('Pengguna tidak ditemukan', 'invalid');
  withLock_(function () {
    var t = table_('Anggota');
    var idx = -1;
    t.rows.forEach(function (r, i) { if (r.board_id === boardId && r.user_id === userId) idx = i; });
    if (!peran) {
      if (idx >= 0) { t.sh.deleteRow(idx + 2); invalidate_('Anggota'); }
      return;
    }
    if (ROLES.indexOf(peran) < 0) throw err_('Peran tidak valid', 'invalid');
    var row = idx >= 0 ? t.rows[idx] : { id: newId_('m'), board_id: boardId, user_id: userId };
    row.peran = peran;
    row.diubah = now_();
    upsert_('Anggota', row);
  });
  return { data: dataFor_(me) };
}

/* ============================ Sheet helpers ============================ */

var MEMO_ = {};
var REQ_TIME_ = '';

function ss_() {
  var id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
}
function sheet_(name) {
  var sh = ss_().getSheetByName(name);
  if (!sh && TAB_BARU_.indexOf(name) >= 0) sh = buatTab_(name);
  if (!sh) throw err_('Tab "' + name + '" belum ada. Jalankan setup().', 'error');
  return sh;
}
// Tab PKP dibuat sendiri saat pertama dipakai, jadi memperbarui server cukup tempel kode + Deploy.
var TAB_BARU_ = ['Indikator', 'Verifikasi', 'Profil'];
function buatTab_(name) {
  var ss = ss_(), sh;
  try { sh = ss.insertSheet(name); } catch (e) { // dibuat permintaan lain pada saat yang sama
    SpreadsheetApp.flush();
    sh = ss.getSheetByName(name);
    if (!sh) throw err_('Server sedang sibuk, dicoba lagi otomatis', 'busy');
    return sh;
  }
  var h = SCHEMA[name];
  if (sh.getMaxColumns() < h.length) sh.insertColumnsAfter(sh.getMaxColumns(), h.length - sh.getMaxColumns());
  sh.getRange(1, 1, sh.getMaxRows(), h.length).setNumberFormat('@');
  sh.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold').setBackground('#e8eefc');
  sh.setFrozenRows(1);
  return sh;
}
// Tambahkan kolom baru di Sheet lama secara otomatis (sekali; dicatat di Script Properties).
function ensureColumns_(name, sh) {
  var h = SCHEMA[name];
  var props = PropertiesService.getScriptProperties();
  var key = 'COLS_' + name;
  if (props.getProperty(key) === String(h.length)) return;
  if (sh.getMaxColumns() < h.length) sh.insertColumnsAfter(sh.getMaxColumns(), h.length - sh.getMaxColumns());
  var cur = sh.getRange(1, 1, 1, h.length).getValues()[0];
  for (var i = 0; i < h.length; i++) {
    if (String(cur[i] || '') === h[i]) continue;
    if (cur[i] !== '' && cur[i] !== null) throw err_('Kolom ' + (i + 1) + ' di tab "' + name + '" berisi "' + cur[i] + '", seharusnya "' + h[i] + '". Jangan menyisipkan/menggeser kolom di Sheet.', 'error');
    sh.getRange(1, i + 1).setValue(h[i]).setFontWeight('bold').setBackground('#e8eefc');
    sh.getRange(1, i + 1, sh.getMaxRows(), 1).setNumberFormat('@');
  }
  props.setProperty(key, String(h.length));
}
function table_(name) {
  if (MEMO_[name]) return MEMO_[name];
  var sh = sheet_(name);
  ensureColumns_(name, sh);
  var h = SCHEMA[name];
  var n = sh.getLastRow() - 1;
  var vals = n > 0 ? sh.getRange(2, 1, n, h.length).getValues() : [];
  var rows = vals.map(function (r) {
    var o = {};
    h.forEach(function (k, i) {
      var v = r[i];
      // Sheets bisa mengubah teks mirip tanggal menjadi Date (baris lama sebelum perbaikan): kembalikan ke format aslinya.
      if (v instanceof Date) v = k === 'periode' ? Utilities.formatDate(v, ssTz_(), 'yyyy-MM')
        : TS_COLS_[k] ? v.toISOString() : Utilities.formatDate(v, ssTz_(), 'yyyy-MM-dd');
      o[k] = v === null || v === undefined ? '' : String(v);
    });
    return o;
  });
  var index = {};
  rows.forEach(function (r, i) { if (r.id) index[r.id] = i; });
  MEMO_[name] = { sh: sh, h: h, rows: rows, index: index };
  return MEMO_[name];
}
// Zona waktu Sheet: tanggal hasil konversi otomatis Sheets berada di zona ini (jam 00:00).
function ssTz_() {
  if (!MEMO_._tz) { try { MEMO_._tz = ss_().getSpreadsheetTimeZone() || TZ; } catch (e) { MEMO_._tz = TZ; } }
  return MEMO_._tz;
}
function invalidate_(name) { delete MEMO_[name]; }
function byId_(name, id) {
  var t = table_(name);
  var i = t.index[id];
  return i === undefined ? null : t.rows[i];
}
function upsert_(name, obj) {
  var t = table_(name);
  var row = t.h.map(function (k) { return cell_(obj[k]); });
  var i = obj.id !== undefined ? t.index[obj.id] : undefined;
  if (i !== undefined) {
    t.sh.getRange(i + 2, 1, 1, t.h.length).setValues([row]);
    t.rows[i] = obj;
  } else {
    t.sh.appendRow(row);
    t.rows.push(obj);
    if (obj.id) t.index[obj.id] = t.rows.length - 1;
  }
}
// Kolom waktu lengkap (ISO) — dipakai untuk sinkron delta, jadi jamnya tidak boleh hilang.
var TS_COLS_ = { dibuat: 1, diubah: 1, waktu: 1, kedaluwarsa: 1 };
// Simpan selalu sebagai TEKS: cegah rumus ("=..."), dan cegah Sheets mengubah "2026-12" / tanggal / waktu
// menjadi nilai tanggal atau angka berawalan nol menjadi angka. Apostrof tidak ikut tersimpan sebagai isi.
function cell_(v) {
  v = v === undefined || v === null ? '' : String(v);
  if (/^[=+@]/.test(v)) return "'" + v;
  if (/^\d{4}-\d{1,2}(-\d{1,2})?([T ]\d{1,2}:\d{2}.*)?$/.test(v) || /^0\d+$/.test(v)) return "'" + v;
  // "1.10" (kode) atau "2.6" (angka desimal) bisa dibaca Sheets berbahasa Indonesia sebagai 1.1, ribuan, atau tanggal
  if (/^\d+(\.\d+)+$/.test(v)) return "'" + v;
  return v;
}
function withLock_(fn) {
  var lock = LockService.getScriptLock();
  // Tidak dapat giliran dalam 25 detik: kirim tanda "sibuk" agar aplikasi mencoba lagi otomatis.
  if (!lock.tryLock(25000)) throw err_('Server sedang sibuk, dicoba lagi otomatis', 'busy');
  try {
    // baca ulang data terbaru di dalam kunci
    MEMO_ = {};
    return fn();
  } finally {
    SpreadsheetApp.flush();
    lock.releaseLock();
  }
}
// Folder per bulan. Id disimpan agar tidak dicari ulang; pembuatan folder baru dijaga kunci singkat
// supaya dua unggahan serentak tidak membuat dua folder bernama sama.
function periodFolder_(periode) {
  var props = PropertiesService.getScriptProperties();
  var key = 'FOLDER_' + periode;
  var known = props.getProperty(key);
  if (known) { try { return DriveApp.getFolderById(known); } catch (e) { /* folder dihapus: buat lagi */ } }
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) throw err_('Server sedang sibuk, dicoba lagi otomatis', 'busy');
  try {
    var root = DriveApp.getFolderById(props.getProperty('FOLDER_ID'));
    var it = root.getFoldersByName(periode);
    var folder = it.hasNext() ? it.next() : root.createFolder(periode);
    props.setProperty(key, folder.getId());
    return folder;
  } finally {
    lock.releaseLock();
  }
}

/* ============================ Utils ============================ */

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
function err_(msg, code) { var e = new Error(msg); e.code = code; return e; }
function now_() { return new Date().toISOString(); }
function newId_(p) { return p + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function safeName_(s) { return String(s).replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '_'); }
function hash_(s) {
  var raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s), Utilities.Charset.UTF_8);
  return raw.map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
}
