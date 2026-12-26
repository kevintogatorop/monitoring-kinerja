// Keadaan layar bersama (tahun, bulan, filter) dan pemilih data yang dipakai banyak fitur.
import { FITUR, FITUR_KARTU, state } from '../data/store.js';
import { avatarColor, esc, initials } from '../inti/format.js';
import { BOARD_COLORS, papanKlaster, peranKlaster } from '../inti/izin.js';

export const app = document.getElementById('app');
const CFG = window.RPK_CONFIG || {};
export const APP_NAME = CFG.NAMA_APLIKASI || 'Monitoring Kinerja Digital Puskesmas';
export const APP_SUB = CFG.SUBJUDUL || 'Penilaian Kinerja Puskesmas (PKP)';
export const MAX_USERS = CFG.MAX_USERS || 50;
export const TAHUN_AWAL = 2026; // tahun pertama yang dipantau

const kini = new Date();
export const ui = { tahun: Math.max(TAHUN_AWAL, kini.getFullYear()), bulan: kini.getMonth() + 1, periode: `t${Math.ceil((kini.getMonth() + 1) / 3)}`, search: '', filter: 'semua' };
export const wide = () => matchMedia('(min-width: 900px)').matches;
export const finePointer = () => matchMedia('(pointer: fine)').matches;

const KOSONG = { users: [], boards: [], members: [], indikator: [], verifikasi: [], profil: [], notes: [], bukti: [], cards: [] };
export const D = () => state.data || KOSONG;
export const userById = id => D().users.find(u => u.id === id);
export const boardById = id => D().boards.find(b => b.id === id);
export const buktiOf = id => D().bukti.filter(b => b.kartu_id === id);
export const notesOf = id => D().notes.filter(n => n.kartu_id === id);
export const membersOf = bid => D().members.filter(m => m.board_id === bid);
export const firstName = u => (u ? u.nama.replace(/^(dr|drg|ns|bd|apt)\.?\s+/i, '').split(' ')[0] : '?');
export const hhmm = iso => { const d = new Date(iso); return `${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`; };

export const serverSiap = () => D().fitur === FITUR;
/** Papan kerja aktif bila server sudah mengirim kartu (Code.gs pkp2). */
export const kartuSiap = () => serverSiap() && D().kartu === FITUR_KARTU;
export const kartuById = id => (D().cards || []).find(c => c.id === id);
export const peranK = k => peranKlaster(state.me, k, D().boards, D().members);
export const bolehIsi = k => serverSiap() && ['admin', 'anggota'].includes(peranK(k));
export const adminK = k => serverSiap() && peranK(k) === 'admin';
export const klasterSaya = () => [1, 2, 3, 4, 5].filter(k => peranK(k));
export const papanK = k => papanKlaster(k, D().boards) || { id: '', nama: `Klaster ${k}`, warna: BOARD_COLORS[k - 1] };
export const profil = () => ({ puskesmas: 'Abung Kunang', kecamatan: '', kabupaten: '', tipe: '1', ...(D().profil.find(p => p.id === `f_${ui.tahun}`) || {}) });

export function avatar(userId, size = '') {
  const u = userById(userId);
  const name = u ? u.nama : '?';
  return `<span class="av ${size}" style="background:${avatarColor(userId)}" title="${esc(name)}">${esc(initials(name))}</span>`;
}
export const boardAv = (k, size = '') => `<span class="bd-av ${size}" style="--bc:${esc(papanK(k).warna || '#00753B')}">${k}</span>`;

export const teks = s => esc(s).replace(/\n/g, '<br>');
export const lengkap = () => klasterSaya().length === 5;
