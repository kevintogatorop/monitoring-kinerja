/**
 * Pembaca file Excel (.xlsx) kecil tanpa pustaka luar — cukup untuk tabel RPK/RUK.
 * Membaca: nama lembar, isi sel (teks/angka), dan sel gabungan (merge).
 * Memakai DecompressionStream bawaan browser (Chrome/Android/Safari modern).
 */

const td = new TextDecoder('utf-8');

/* ---------- ZIP ---------- */

async function inflateRaw(bytes) {
  const ds = new DecompressionStream('deflate-raw');
  const stream = new Blob([bytes]).stream().pipeThrough(ds);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function unzip(buf) {
  const u8 = new Uint8Array(buf);
  const dv = new DataView(buf);
  // cari End Of Central Directory dari belakang
  let eocd = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('Bukan file Excel (.xlsx) yang valid');
  const count = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const entries = {};
  for (let n = 0; n < count; n++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('File Excel rusak');
    const method = dv.getUint16(p + 10, true);
    const csize = dv.getUint32(p + 20, true);
    const nameLen = dv.getUint16(p + 28, true);
    const extraLen = dv.getUint16(p + 30, true);
    const commLen = dv.getUint16(p + 32, true);
    const local = dv.getUint32(p + 42, true);
    const name = td.decode(u8.subarray(p + 46, p + 46 + nameLen));
    entries[name] = { method, csize, local };
    p += 46 + nameLen + extraLen + commLen;
  }
  return {
    has: name => !!entries[name],
    async text(name) {
      const e = entries[name];
      if (!e) return null;
      const lp = e.local;
      const start = lp + 30 + dv.getUint16(lp + 26, true) + dv.getUint16(lp + 28, true);
      const raw = u8.subarray(start, start + e.csize);
      if (e.method === 0) return td.decode(raw);
      if (e.method === 8) return td.decode(await inflateRaw(raw));
      throw new Error('Format kompresi Excel tidak didukung');
    },
  };
}

/* ---------- XML kecil ---------- */

function decodeXml(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|lt|gt|amp|quot|apos);/gi, (m, e) => {
    if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
    return { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" }[e.toLowerCase()];
  });
}
function attr(tag, name) {
  const m = tag.match(new RegExp(`\\s${name}="([^"]*)"`));
  return m ? decodeXml(m[1]) : null;
}
// gabungkan semua <t> di dalam satu blok (teks biasa maupun rich text), abaikan teks fonetik <rPh>
function textOf(xml) {
  xml = xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '');
  let out = '';
  xml.replace(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g, (m, t) => { out += t; return m; });
  return decodeXml(out);
}

export function colIndex(letters) {
  let n = 0;
  for (const ch of letters.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}
function parseRef(ref) {
  const m = /^([A-Z]+)(\d+)$/i.exec(ref);
  return m ? { c: colIndex(m[1]), r: parseInt(m[2], 10) - 1 } : null;
}

/* ---------- Workbook ---------- */

/**
 * @param {ArrayBuffer} buf isi file .xlsx
 * @returns {Promise<{sheets: {name: string, rows: string[][], merges: {r1,c1,r2,c2}[]}[]}>}
 * rows[r][c] = teks sel apa adanya ('' bila kosong). Sel gabungan TIDAK diisi di sini (lihat fillMerges).
 */
export async function readXlsx(buf) {
  const zip = await unzip(buf);
  const wbXml = await zip.text('xl/workbook.xml');
  if (!wbXml) throw new Error('Bukan file Excel (.xlsx) yang valid');
  const relsXml = (await zip.text('xl/_rels/workbook.xml.rels')) || '';
  const rels = {};
  relsXml.replace(/<Relationship\b[^>]*>/g, tag => { rels[attr(tag, 'Id')] = attr(tag, 'Target'); return tag; });

  const shared = [];
  const sstXml = await zip.text('xl/sharedStrings.xml');
  if (sstXml) sstXml.replace(/<si>([\s\S]*?)<\/si>|<si\/>/g, (m, inner) => { shared.push(inner ? textOf(inner) : ''); return m; });

  const sheets = [];
  const sheetTags = wbXml.match(/<sheet\b[^>]*>/g) || [];
  for (const tag of sheetTags) {
    const name = attr(tag, 'name');
    const rid = attr(tag, 'r:id');
    let target = rels[rid] || '';
    if (!target) continue;
    target = target.startsWith('/') ? target.slice(1) : 'xl/' + target.replace(/^\.\//, '');
    const xml = await zip.text(target);
    if (!xml) continue;
    const rows = [];
    const cellRe = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
    let m;
    while ((m = cellRe.exec(xml))) {
      const head = '<c' + m[1] + '>';
      const ref = parseRef(attr(head, 'r') || '');
      if (!ref) continue;
      const t = attr(head, 't');
      const body = m[2] || '';
      let v = '';
      if (t === 'inlineStr') v = textOf(body);
      else {
        const vm = body.match(/<v>([\s\S]*?)<\/v>/);
        const raw = vm ? decodeXml(vm[1]) : '';
        if (t === 's') v = shared[parseInt(raw, 10)] ?? '';
        else if (t === 'b') v = raw === '1' ? 'TRUE' : raw ? 'FALSE' : '';
        else if (t === 'str' || t === 'e') v = raw;
        else v = raw === '' ? '' : String(Number(raw)) === 'NaN' ? raw : formatNumber(raw);
      }
      if (v === '') continue;
      (rows[ref.r] ||= [])[ref.c] = v;
    }
    const merges = [];
    (xml.match(/<mergeCell\b[^>]*>/g) || []).forEach(tg => {
      const [a, b] = (attr(tg, 'ref') || '').split(':');
      const p1 = parseRef(a || ''), p2 = parseRef(b || a || '');
      if (p1 && p2) merges.push({ r1: p1.r, c1: p1.c, r2: p2.r, c2: p2.c });
    });
    const width = rows.reduce((w, r) => Math.max(w, r ? r.length : 0), 0);
    const norm = Array.from({ length: rows.length }, (_, i) => Array.from({ length: width }, (_, j) => (rows[i] && rows[i][j]) || ''));
    sheets.push({ name, rows: norm, merges });
  }
  return { sheets };
}

// angka disimpan Excel sebagai teks desimal; bulatkan galat pecahan kecil (mis. 0.30000000000000004)
function formatNumber(raw) {
  const n = Number(raw);
  if (Number.isInteger(n)) return String(n);
  return String(Math.round(n * 1e9) / 1e9);
}

/** Salin nilai sel kiri-atas ke semua sel dalam area gabungan. Mengembalikan salinan baris. */
export function fillMerges(sheet) {
  const rows = sheet.rows.map(r => r.slice());
  for (const g of sheet.merges) {
    const v = (rows[g.r1] && rows[g.r1][g.c1]) || '';
    for (let r = g.r1; r <= g.r2; r++) {
      rows[r] ||= [];
      for (let c = g.c1; c <= g.c2; c++) rows[r][c] = v;
    }
  }
  return rows;
}
