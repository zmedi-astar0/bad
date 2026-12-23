import crypto from 'node:crypto';
export const uuid = () => crypto.randomUUID();
export const nowIso = () => new Date().toISOString();
export const addMinutes = (iso, min) => new Date(Date.parse(iso) + min * 60000).toISOString();
export const addSeconds = (iso, sec) => new Date(Date.parse(iso) + sec * 1000).toISOString();

// أحرف بلا لبس (بدون 0/O و1/I/L) — 31 حرفًا × 8 خانات ≈ 8.5 تريليون احتمال
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function randomInviteCode() {
  const bytes = crypto.randomBytes(8);
  let out = '';
  for (let i = 0; i < 8; i++) out += ALPHABET[bytes[i] % ALPHABET.length];
  return `${out.slice(0, 4)}-${out.slice(4)}`;
}
export const normalizeCode = (raw) => {
  const c = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return c.length === 8 ? `${c.slice(0, 4)}-${c.slice(4)}` : null;
};
