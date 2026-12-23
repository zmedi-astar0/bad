import { GameError, pickN, normAr, winnerByScore, shiftTimes, publicState } from './util.js';

const SENTENCES = [
  'الحب هو أن تجد في شخص آخر مكانًا آمنًا لقلبك',
  'كل لحظة معك تستحق أن تُحفظ في الذاكرة',
  'السعادة الحقيقية هي أن نضحك معًا على أبسط الأشياء',
  'النجوم تبدو أجمل حين نراها مع من نحب',
  'لا شيء يعدل لحظة هدوء بجانب من تحب',
  'القلوب التي تتفاهم لا تحتاج إلى كثير من الكلام',
  'سنكتب معًا قصة جميلة صفحة بعد صفحة',
  'البحر يبدو أوسع وأهدأ حين نشاركه مع من نحب',
];
const ROUNDS = 3;

function startRound(s, now) {
  s.text = s._texts[s.round - 1];
  s.phase = 'countdown';
  s.startAt = now + 3000;
  s.deadline = null;
  s.progress = { [s.players[0]]: 0, [s.players[1]]: 0 };
  s.times = { [s.players[0]]: null, [s.players[1]]: null };
  s.nextAt = null;
}
function resolve(s, now) {
  const [p1, p2] = s.players;
  const t1 = s.times[p1];
  const t2 = s.times[p2];
  let w = null;
  if (t1 !== null && (t2 === null || t1 < t2)) w = p1;
  else if (t2 !== null && (t1 === null || t2 < t1)) w = p2;
  s.roundWinner = w;
  if (w) s.scores[w]++;
  s.phase = 'between';
  s.nextAt = now + 3500;
}

export default {
  key: 'typing', name: 'سرعة الكتابة', category: 'challenge', icon: 'keyboard',
  description: 'اكتبا الجملة نفسها، والأسرع في كل جولة يكسب نقطة',
  tickMs: 300,
  init({ players: [a, b], rng, now }) {
    const s = { rounds: ROUNDS, round: 1, scores: { [a]: 0, [b]: 0 }, _texts: pickN(SENTENCES, ROUNDS, rng), over: false, players: [a, b], roundWinner: null };
    startRound(s, now());
    return s;
  },
  view(s) { return { ...publicState(s), text: s.phase === 'countdown' ? null : s.text }; }, // لا يظهر النص قبل البدء
  action(s, uid, a, { now }) {
    if (s.phase !== 'typing') throw new GameError('انتظر بدء الجولة');
    if (a.type === 'progress') {
      s.progress[uid] = Math.max(0, Math.min(s.text.length, Number(a.len) || 0));
      return { silent: true, event: { type: 'progress', uid, len: s.progress[uid] } };
    }
    if (a.type !== 'submit') throw new GameError('أمر غير معروف');
    if (s.times[uid] !== null) throw new GameError('أنهيت هذه الجولة');
    if (normAr(a.text) !== normAr(s.text)) throw new GameError('النص غير مطابق، راجع الكتابة');
    const elapsed = now() - s.startAt;
    if (elapsed < s.text.length * 25) throw new GameError('كتابة غير طبيعية السرعة');
    s.times[uid] = elapsed;
    s.progress[uid] = s.text.length;
    if (s.times[s.players[0]] !== null && s.times[s.players[1]] !== null) resolve(s, now());
  },
  tick(s, { now }) {
    const t = now();
    if (s.phase === 'countdown' && t >= s.startAt) { s.phase = 'typing'; s.deadline = s.startAt + 60000; return true; }
    if (s.phase === 'typing' && t >= s.deadline) { resolve(s, t); return true; }
    if (s.phase === 'between' && t >= s.nextAt) {
      if (s.round >= s.rounds) { s.over = true; return true; }
      s.round++;
      startRound(s, t);
      return true;
    }
    return false;
  },
  onResume(s, ms) { shiftTimes(s, ms, ['startAt', 'deadline', 'nextAt']); },
  result: (s) => ({ winner: winnerByScore(s), scores: s.scores }),
};
