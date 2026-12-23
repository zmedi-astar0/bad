// أدوات مشتركة بين وحدات الألعاب
export class GameError extends Error {
  constructor(message) { super(message); this.expose = true; this.code = 'game_error'; }
}
export const other = (players, uid) => players.find((p) => p !== uid);
export const idxOf = (players, uid) => players.indexOf(uid);
export function shuffle(arr, rng) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export const pick = (arr, rng) => arr[Math.floor(rng() * arr.length)];
export const pickN = (arr, n, rng) => shuffle(arr, rng).slice(0, n);
// مولّد أرقام عشوائية حتمي (يستخدمه سباقا السيارات والعوائق ليرى الطرفان العوائق نفسها)
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// العرض الافتراضي: يحذف الحقول الخاصة بالخادم (التي تبدأ بـ _)
export function publicState(state) {
  const out = {};
  for (const [k, v] of Object.entries(state)) if (!k.startsWith('_')) out[k] = v;
  return out;
}
export const scoresOf = (state) => Object.fromEntries(state.players.map((p) => [p, state.scores?.[p] ?? 0]));
// الفائز بالنقاط الأعلى (null عند التعادل)
export function winnerByScore(state) {
  const [a, b] = state.players;
  const sa = state.scores[a] ?? 0;
  const sb = state.scores[b] ?? 0;
  return sa === sb ? null : sa > sb ? a : b;
}
// توحيد الحروف العربية للمقارنة (الهمزات، التاء المربوطة، الألف المقصورة، التشكيل)
export const normAr = (s) => String(s ?? '')
  .replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي')
  .replace(/ة/g, 'ه').replace(/[ؤئ]/g, 'ء').replace(/\s+/g, ' ').trim().toLowerCase();
// تأجيل مواعيد الحالة بعد توقف مؤقت (عند عودة اللاعب)
export function shiftTimes(state, ms, keys) { for (const k of keys) if (typeof state[k] === 'number') state[k] += ms; }
