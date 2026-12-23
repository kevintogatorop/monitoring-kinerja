/**
 * Membaca tabel RPK/RUK Puskesmas (dari file Excel atau tempelan) menjadi daftar kegiatan.
 * Tanpa DOM, supaya bisa diuji di Node.
 *
 * Aturan baca:
 * - Baris judul kolom dicari otomatis (sel "KEGIATAN"); kolom dikenali dari namanya, jadi RPK (15 kolom)
 *   maupun RUK (14 kolom, tanpa Waktu) sama-sama terbaca.
 * - Baris bagian yang hanya berisi satu teks (mis. YANKES, KESMAS, P2) menjadi "bidang".
 * - Satu kegiatan bisa punya beberapa baris rincian anggaran (mis. transport + konsumsi):
 *   baris lanjutan digabung ke kegiatan di atasnya, tidak dibuang.
 * - Sel gabungan (merge) diisi dari sel kiri-atasnya.
 * - Teks sumber TIDAK dikoreksi; kejanggalan hanya dilaporkan sebagai peringatan.
 */

export const FIELD_LABEL = {
  no: 'No', klaster: 'Klaster', jenis_upaya: 'Jenis Upaya Kesehatan', judul: 'Kegiatan', tujuan: 'Tujuan Kegiatan',
  sasaran: 'Sasaran', target: 'Target', pj: 'Penanggung Jawab', waktu: 'Waktu Pelaksanaan',
  kebutuhan_sd: 'Kebutuhan Sumber Daya', rincian_anggaran: 'Rincian Anggaran', sumber_anggaran: 'Sumber Anggaran',
  lintas_sektor: 'Lintas Sektor', indikator_output: 'Indikator Kerja', indikator_outcome: 'Indikator Kerja (2)',
};

// Urutan kolom bila tabel ditempel tanpa baris judul (format RPK 15 kolom).
export const DEFAULT_COLS = ['no', 'klaster', 'jenis_upaya', 'judul', 'tujuan', 'sasaran', 'target', 'pj', 'waktu',
  'kebutuhan_sd', 'rincian_anggaran', 'sumber_anggaran', 'lintas_sektor', 'indikator_output', 'indikator_outcome'];

const BULAN = ['januari', 'februari', 'maret', 'april', 'mei', 'juni', 'juli', 'agustus', 'september', 'oktober', 'november', 'desember'];
const BULAN_SINGKAT = { jan: 1, feb: 2, peb: 2, mar: 3, apr: 4, mei: 5, may: 5, jun: 6, jul: 7, agu: 8, ags: 8, agt: 8, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, nop: 11, des: 12, dec: 12 };

const clean = s => String(s ?? '').replace(/\s+/g, ' ').trim();

/* ---------- Judul kolom ---------- */

function headerKey(text) {
  const t = clean(text).toUpperCase();
  if (!t) return null;
  if (/^NO\.?$|^NOMOR$/.test(t)) return 'no';
  if (/^KLASTER/.test(t)) return 'klaster';
  if (/JENIS\s*UPAYA|UPAYA KESEHATAN|^PROGRAM$/.test(t)) return 'jenis_upaya';
  if (/^(NAMA\s+)?KEGIATAN$|^RINCIAN KEGIATAN$/.test(t)) return 'judul';
  if (/^TUJUAN/.test(t)) return 'tujuan';
  if (/^SASARAN/.test(t)) return 'sasaran';
  if (/^TARGET/.test(t)) return 'target';
  if (/PENANGGUNG\s*JAWAB|^PJ\b/.test(t)) return 'pj';
  if (/^WAKTU|JADWAL/.test(t)) return 'waktu';
  if (/KEBUTUHAN\s*SUMBER|SUMBER\s*DAYA/.test(t)) return 'kebutuhan_sd';
  if (/RINCIAN\s*ANGGARAN|^ANGGARAN$|^BIAYA/.test(t)) return 'rincian_anggaran';
  if (/SUMBER\s*(ANGGARAN|DANA|BIAYA)/.test(t)) return 'sumber_anggaran';
  if (/LINTAS\s*SEKTOR|MITRA/.test(t)) return 'lintas_sektor';
  if (/OUTCOME/.test(t)) return 'indikator_outcome';
  if (/INDIKATOR/.test(t)) return 'indikator'; // dua kolom "INDIKATOR KERJA": yang pertama → output, kedua → outcome
  return null;
}

/** Cari baris judul kolom. Mengembalikan { row, cols: {field: colIndex} } atau null. */
export function findHeader(rows) {
  for (let r = 0; r < Math.min(rows.length, 30); r++) {
    const row = rows[r] || [];
    if (!row.some(v => headerKey(v) === 'judul')) continue;
    const cols = {};
    row.forEach((v, c) => {
      let k = headerKey(v);
      if (k === 'indikator') k = cols.indikator_output === undefined ? 'indikator_output' : 'indikator_outcome';
      if (k && cols[k] === undefined) cols[k] = c;
    });
    return { row: r, cols };
  }
  return null;
}

/* ---------- Waktu & tahun ---------- */

function monthOf(word) {
  const w = word.toLowerCase();
  const i = BULAN.indexOf(w);
  if (i >= 0) return i + 1;
  return BULAN_SINGKAT[w.slice(0, 3)] && w.length <= 4 ? BULAN_SINGKAT[w.slice(0, 3)] : (BULAN.findIndex(b => b.startsWith(w) && w.length >= 3) + 1) || 0;
}

/**
 * "Januari-Desember 2026" → { months: [1..12], year: 2026 }
 * "Maret, Juni, September" → [3, 6, 9]; "Triwulan II" → [4,5,6]; "Setiap bulan"/"Rutin" → 1..12; tidak dikenal → [].
 */
export function parseWaktu(text) {
  const t = clean(text).toLowerCase();
  const ym = t.match(/\b(20\d\d)\b/);
  const year = ym ? Number(ym[1]) : null;
  if (!t) return { months: [], year };
  if (/setiap bulan|tiap bulan|per ?bulan|sepanjang tahun|rutin/.test(t)) return { months: range(1, 12), year };
  const tw = t.match(/triwulan\s*(iv|iii|ii|i|[1-4])/);
  if (tw) { const q = { i: 1, ii: 2, iii: 3, iv: 4 }[tw[1]] || Number(tw[1]); return { months: range(q * 3 - 2, q * 3), year }; }
  const sm = t.match(/semester\s*(ii|i|[12])/);
  if (sm) { const s = { i: 1, ii: 2 }[sm[1]] || Number(sm[1]); return { months: range(s * 6 - 5, s * 6), year }; }
  const tokens = [];
  t.replace(/s\/d|sampai|hingga|[a-z]+|-|–|—/g, m => { tokens.push(m); return m; });
  const months = new Set();
  for (let i = 0; i < tokens.length; i++) {
    const m = monthOf(tokens[i]);
    if (!m) continue;
    const sep = tokens[i + 1];
    const m2 = tokens[i + 2] ? monthOf(tokens[i + 2]) : 0;
    if (m2 && /^(-|–|—|s\/d|sampai|hingga)$/.test(sep || '')) {
      if (m2 >= m) range(m, m2).forEach(x => months.add(x)); else { range(m, 12).forEach(x => months.add(x)); range(1, m2).forEach(x => months.add(x)); }
      i += 2;
    } else months.add(m);
  }
  return { months: [...months].sort((a, b) => a - b), year };
}
function range(a, b) { const out = []; for (let i = a; i <= b; i++) out.push(i); return out; }

/* ---------- Anggaran ---------- */

const toNum = s => Number(String(s).replace(/\./g, '').replace(/,(?=\d{1,2}$)/, '.'));
const rp = n => 'Rp ' + Math.round(n).toLocaleString('id-ID');

/**
 * Jumlahkan rincian anggaran. Setiap butir dipisah koma; bila ada "= N", N dipakai, bila tidak, angka terakhir.
 * Juga memeriksa perkalian "a x b x c = N" dan format angka ribuan yang tidak lazim.
 * @returns {{total: number, issues: string[]}}
 */
export function sumRincian(text) {
  let total = 0;
  const issues = [];
  const items = String(text || '').split(/\n|,(?!\d{3}\b)/).map(s => s.trim()).filter(Boolean);
  for (const item of items) {
    for (const tok of item.match(/\d[\d.]*/g) || []) {
      const t = tok.replace(/\.$/, '');
      if (t.includes('.') && !/^\d{1,3}(\.\d{3})+$/.test(t)) issues.push(`format angka "${t}" tidak lazim`);
    }
    const eq = item.lastIndexOf('=');
    if (eq >= 0) {
      const right = (item.slice(eq + 1).match(/\d[\d.]*/) || [])[0];
      if (!right) continue;
      const n = toNum(right.replace(/\.$/, ''));
      total += n;
      const left = (item.slice(0, eq).match(/\d[\d.]*/g) || []).map(x => toNum(x.replace(/\.$/, '')));
      if (left.length > 1) {
        const prod = left.reduce((a, b) => a * b, 1);
        if (Math.abs(prod - n) > 0.5) issues.push(`hitungan "${clean(item.slice(0, eq))}" = ${rp(prod)}, tertulis ${rp(n)}`);
      }
    } else {
      const nums = item.match(/\d[\d.]*/g);
      if (nums) total += toNum(nums[nums.length - 1].replace(/\.$/, ''));
    }
  }
  return { total, issues };
}

/* ---------- Klaster ---------- */

/**
 * Usulan klaster (nomor 1–5) bila kolom Klaster di file kosong. Mengikuti pembagian klaster ILP;
 * admin tetap bisa mengubahnya di layar impor.
 */
export function suggestKlaster(jenis, bidang) {
  const j = clean(jenis).toLowerCase();
  if (/blud|operasional|manajemen|tata kelola|administrasi|keuangan|sdm|mutu|ukbm|pemberdayaan|promosi kesehatan|advokasi|kemitraan/.test(j)) return 1;
  if (/imunisasi|ibu hamil|persalinan|nifas|bayi|balita|anak|remaja|usia sekolah|pendidikan dasar|gizi/.test(j)) return 2;
  if (/jiwa|odgj|odmk|lansia|usia lanjut|dewasa|usia produktif/.test(j)) return 3;
  if (/menular|tb\b|tbc|terduga|surveilans|kesehatan lingkungan|kesling|vektor|malaria|dbd|kusta|hiv|ims|hepatitis/.test(j)) return 4;
  if (/tidak menular|ptm/.test(j)) return 3;
  const b = clean(bidang).toUpperCase();
  if (b === 'YANKES' || b === 'UKP') return 5;
  if (b === 'P2' || b === 'P2P') return 4;
  return 0;
}
export function klasterNo(text) {
  const m = clean(text).match(/klaster\s*(\d)/i) || clean(text).match(/^(\d)$/);
  return m ? Number(m[1]) : 0;
}

/* ---------- Kunci stabil ---------- */

// FNV-1a 2×32 bit → 12 karakter base36. Sama untuk kegiatan yang sama, sehingga impor ulang memperbarui, bukan menggandakan.
export function rpkKey(bidang, jenis, judul) {
  const s = [bidang, jenis, judul].map(x => clean(x).toLowerCase()).join('|');
  let h1 = 0x811c9dc5, h2 = 0x01000193 ^ 0x5bd1e995;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ c, 0x01000193 + 0x2c) >>> 0;
  }
  return h1.toString(36).padStart(7, '0') + h2.toString(36).padStart(7, '0').slice(0, 5);
}

/* ---------- Pembaca utama ---------- */

/**
 * @param {string[][]} raw   baris apa adanya (sel gabungan kosong selain kiri-atas)
 * @param {string[][]} [filled] baris dengan sel gabungan sudah diisi (default = raw)
 * @param {{sheetName?: string}} [opt]
 * @returns {{ items: object[], year: number|null, title: string, warnings: {row: number, judul: string, text: string}[], hasHeader: boolean }}
 *   items[i]: field kartu + {row, bidang, klaster_no, months, anggaran, kode_rpk}
 */
export function parseRpkRows(raw, filled = raw, opt = {}) {
  const head = findHeader(filled);
  let cols, start, hasHeader = true;
  if (head) { cols = head.cols; start = head.row + 1; } else {
    hasHeader = false; start = 0;
    cols = Object.fromEntries(DEFAULT_COLS.map((k, i) => [k, i]));
  }
  const width = Math.max(0, ...filled.map(r => (r ? r.length : 0)));
  const title = (filled.slice(0, head ? head.row : 0).flat().find(v => clean(v)) || '');
  const ty = String(title).match(/TAHUN\s*(20\d\d)/i) || String(title).match(/\b(20\d\d)\b/);
  const year = ty ? Number(ty[1]) : null;

  const get = (row, k) => (cols[k] === undefined || !row) ? '' : String(row[cols[k]] ?? '');
  const items = [];
  const warnings = [];
  let bidang = '';
  let cur = null;

  for (let r = start; r < filled.length; r++) {
    const rr = raw[r] || [], fr = filled[r] || [];
    const rawCells = rr.map(clean).filter(Boolean);
    if (!rawCells.length) continue;
    // baris nomor kolom: (1) (2) (3) …
    if (rawCells.every(v => /^\(?\d{1,2}\)?$/.test(v)) && rawCells.length >= 4) continue;
    // baris bagian: satu teks saja, tanpa kegiatan → bidang (YANKES, KESMAS, P2, …)
    const judulRaw = clean(get(rr, 'judul'));
    const judulFill = clean(get(fr, 'judul'));
    const distinctFilled = new Set(fr.map(clean).filter(Boolean));
    const firstIdx = rr.findIndex(v => clean(v));
    if (!judulRaw && rawCells.length === 1 && firstIdx < (cols.judul ?? 3) && (distinctFilled.size === 1 || !judulFill) && !/\d/.test(rawCells[0].replace(/^P2P?$/i, ''))) {
      bidang = rawCells[0].toUpperCase();
      cur = null;
      continue;
    }
    if (judulRaw && !/^kegiatan$/i.test(judulRaw)) {
      const it = { row: r + 1, bidang };
      for (const k of Object.keys(cols)) it[k] = clean(get(fr, k));
      it.judul = judulRaw.replace(/^\d{1,3}\s*[.)]\s*/, '').trim() || judulRaw;
      it.rincian_anggaran = clean(get(rr, 'rincian_anggaran')) || clean(get(fr, 'rincian_anggaran'));
      // Tempelan dari Excel tidak membawa info sel gabungan: isi ke bawah dari kegiatan sebelumnya.
      // No kosong = masih jenis upaya yang sama → No, Klaster, Jenis Upaya diwarisi. Waktu kosong → waktu kegiatan sebelumnya.
      if (filled === raw && cur) {
        if (!it.no) { it.no = it.no || cur.no; it.klaster = it.klaster || cur.klaster; it.jenis_upaya = it.jenis_upaya || cur.jenis_upaya; }
        if (!it.waktu && cur.waktu && cols.waktu !== undefined) it.waktu = cur.waktu;
      }
      it._sd = [it.kebutuhan_sd].filter(Boolean);
      it._rin = [it.rincian_anggaran].filter(Boolean);
      items.push(it);
      cur = it;
      continue;
    }
    // baris lanjutan (rincian anggaran tambahan untuk kegiatan di atasnya)
    if (cur) {
      const rin = clean(get(rr, 'rincian_anggaran'));
      if (rin && cur._rin[cur._rin.length - 1] !== rin) cur._rin.push(rin);
      const sd = clean(get(rr, 'kebutuhan_sd'));
      if (sd && !cur._sd.some(x => x.toLowerCase() === sd.toLowerCase())) cur._sd.push(sd);
      for (const k of Object.keys(cols)) {
        if (k === 'rincian_anggaran' || k === 'kebutuhan_sd' || k === 'judul') continue;
        if (!cur[k] && clean(get(rr, k))) cur[k] = clean(get(rr, k));
      }
    }
  }

  // jumlah rincian yang sama persis di dua kegiatan dengan sasaran berbeda → kemungkinan tersalin
  const byRin = {};
  for (const it of items) {
    it.rincian_anggaran = it._rin.join('\n');
    it.kebutuhan_sd = it._sd.join(', ');
    delete it._rin; delete it._sd;
    it.jenis_upaya = it.jenis_upaya || '';
    const w = parseWaktu(it.waktu);
    it.months = w.months;
    it.year = w.year || year;
    const s = sumRincian(it.rincian_anggaran);
    it.anggaran = it.rincian_anggaran ? s.total : '';
    s.issues.forEach(text => warnings.push({ row: it.row, judul: it.judul, text: 'Rincian anggaran: ' + text }));
    it.klaster_no = klasterNo(it.klaster);
    it.kode_rpk = rpkKey(it.bidang, it.jenis_upaya, it.judul);
    if (it.waktu && !it.months.length) warnings.push({ row: it.row, judul: it.judul, text: `Waktu "${it.waktu}" tidak dikenali; bulan dipilih manual` });
    const sas = (it.sasaran.match(/\d[\d.]*/) || [])[0];
    if (sas && Number(sas.replace(/\./g, '')) > 0 && it.rincian_anggaran && !new RegExp(`(^|[^\\d.])${sas.replace(/\./g, '\\.')}(?![\\d])`).test(it.rincian_anggaran)) {
      warnings.push({ row: it.row, judul: it.judul, text: `Jumlah sasaran "${it.sasaran}" tidak muncul di rincian anggaran` });
    }
    if (/^0+$/.test(it.sasaran) || it.anggaran === 0) warnings.push({ row: it.row, judul: it.judul, text: `Sasaran "${it.sasaran || '-'}" dan anggaran ${it.anggaran === '' ? '-' : rp(it.anggaran)}` });
    const key = it.rincian_anggaran.toLowerCase().replace(/\s+/g, ' ');
    if (key) (byRin[key] ||= []).push(it);
  }
  for (const group of Object.values(byRin)) {
    if (group.length < 2 || new Set(group.map(g => g.sasaran.toLowerCase())).size < 2) continue;
    for (const it of group) {
      const others = group.filter(g => g !== it).map(g => `baris ${g.row}`).join(', ');
      warnings.push({ row: it.row, judul: it.judul, text: `Rincian anggaran sama persis dengan ${others}, padahal sasarannya berbeda (mungkin tersalin)` });
    }
  }
  // kegiatan kembar (bidang + jenis + nama sama)
  const seen = {};
  for (const it of items) {
    if (seen[it.kode_rpk]) {
      warnings.push({ row: it.row, judul: it.judul, text: `Nama kegiatan sama dengan baris ${seen[it.kode_rpk]}; dibedakan otomatis` });
      it.kode_rpk = rpkKey(it.bidang, it.jenis_upaya, it.judul + '#' + it.row);
    } else seen[it.kode_rpk] = it.row;
  }
  warnings.sort((a, b) => a.row - b.row);
  return { items, year, title: clean(title), warnings, hasHeader, sheetName: opt.sheetName || '', width };
}

/** Pilih lembar terbaik dari workbook: utamakan nama "RPK", lalu lembar yang punya judul kolom + Waktu. */
export function pickSheet(sheets) {
  const scored = sheets.map(s => {
    const h = findHeader(s.rows);
    let score = h ? 10 : 0;
    if (h && h.cols.waktu !== undefined) score += 5;
    if (/\brpk\b/i.test(s.name)) score += 20;
    return { s, score };
  }).sort((a, b) => b.score - a.score);
  return scored.length && scored[0].score > 0 ? scored[0].s : null;
}

export function formatRp(n) { return n === '' || n === undefined || n === null || isNaN(n) ? '' : rp(Number(n)); }
