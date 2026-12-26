// Linimasa bergaya WhatsApp: catatan, aktivitas, foto, dan dokumen satu kartu/indikator.
import { state } from '../../data/store.js';
import { docKind, docTile } from '../berkas/berkas.js';
import { avatarColor, esc, fmtDate, fmtSize, todayStr } from '../../inti/format.js';
import { icon } from '../../ui/ikon.js';
import { buktiOf, firstName, hhmm, notesOf, userById } from '../../ui/konteks.js';

function dateKey(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function dayLabel(iso) {
  const key = dateKey(new Date(iso));
  const y = new Date(); y.setDate(y.getDate() - 1);
  return key === todayStr() ? 'Hari ini' : key === dateKey(y) ? 'Kemarin' : fmtDate(key, true);
}

export function timelineItems(id) {
  return [
    ...notesOf(id).map(n => ({ t: n.waktu, kind: n.tipe, n })),
    ...buktiOf(id).map(b => ({ t: b.waktu, kind: 'bukti', b })),
  ].sort((a, z) => (a.t || '').localeCompare(z.t || ''));
}

export function timeline(id) {
  const me = state.me;
  const items = timelineItems(id);
  let html = '';
  let day = '';
  for (const it of items) {
    const dl = dayLabel(it.t);
    if (dl !== day) { day = dl; html += `<div class="day"><span>${esc(dl)}</span></div>`; }
    if (it.kind === 'dibaca') {
      html += `<div class="sys"><span>${icon('check')} ${esc(firstName(userById(it.n.user_id)))} sudah membaca arahan · ${hhmm(it.t)}</span></div>`;
      continue;
    }
    if (it.kind === 'aktivitas') {
      html += `<div class="sys"><span>${esc(firstName(userById(it.n.user_id)))} ${esc(it.n.isi)} · ${hhmm(it.t)}</span></div>`;
      continue;
    }
    const uidv = it.kind === 'bukti' ? it.b.user_id : it.n.user_id;
    const mine = uidv === me.id;
    const u = userById(uidv);
    const sender = mine ? '' : `<b class="sender" style="color:${avatarColor(uidv)}">${esc(u ? u.nama : '?')}</b>`;
    if (it.kind === 'bukti') {
      const b = it.b;
      const doc = docKind(b.nama);
      html += `<div class="msg ${mine ? 'out' : 'in'} media">${sender}
        <button class="media-btn" data-act="bukti-view" data-bid="${b.id}" aria-label="${doc ? `Buka ${esc(b.nama)}` : 'Lihat foto'}">${doc ? docTile(b) : `<img data-thumb="${b.id}" alt="Foto bukti">`}</button>
        ${b.keterangan ? `<div class="txt">${esc(b.keterangan)}</div>` : ''}
        <span class="meta">${b._pending ? `${icon('clock')} menunggu sinyal · ` : ''}${doc && b.ukuran ? `${fmtSize(b.ukuran)} · ` : ''}${hhmm(b.waktu)}</span></div>`;
    } else {
      const pin = it.kind === 'arahan' ? `<span class="msg-pin">${icon('pin')}Arahan</span>` : '';
      html += `<div class="msg ${mine ? 'out' : 'in'} ${it.kind === 'arahan' ? 'arahan' : ''}">${sender}${pin}<div class="txt">${esc(it.n.isi).replace(/\n/g, '<br>')}</div><span class="meta">${hhmm(it.t)}</span></div>`;
    }
  }
  if (!items.length) html += '<div class="sys"><span>Belum ada catatan. Tulis catatan atau kirim foto bukti di bawah.</span></div>';
  return html;
}
