import { GameError, pickN, normAr, winnerByScore, publicState, shiftTimes } from './util.js';
import { applyDraw } from './drawing.js';

const WORDS = ['بيت', 'شجرة', 'قطة', 'سيارة', 'شمس', 'قمر', 'وردة', 'كتاب', 'نظارة', 'طائرة', 'سمكة', 'قلب', 'هاتف', 'ساعة', 'مظلة', 'جبل', 'بحر', 'كرسي', 'تفاحة', 'موزة', 'دراجة', 'قارب', 'نجمة', 'فراشة', 'قهوة', 'خاتم', 'هدية', 'كلب', 'مفتاح', 'قلعة'];
const ROUNDS = 4;
const DRAW_MS = 70000;
const CHOOSE_MS = 25000;

function startRound(s, rng, now) {
  s.drawer = s.players[(s.round - 1) % 2];
  s.guesser = s.players.find((p) => p !== s.drawer);
  s._options = pickN(WORDS, 3, rng);
  s._word = null;
  s.wordLength = 0;
  s.strokes = [];
  s.guesses = [];
  s.phase = 'choose';
  s.deadline = now + CHOOSE_MS;
  s.nextAt = null;
  s.last = null;
}
function endRound(s, solved, points, now) {
  s.last = { word: s._word, solved, points };
  s.phase = 'roundEnd';
  s.nextAt = now + 4000;
}

export default {
  key: 'drawGuess', name: 'ارسم وخمّن', category: 'drawing', icon: 'palette',
  description: 'أحدكما يرسم الكلمة والآخر يخمّنها بسرعة',
  tickMs: 300,
  init({ players: [a, b], rng, now }) {
    const s = { round: 1, rounds: ROUNDS, scores: { [a]: 0, [b]: 0 }, over: false, players: [a, b] };
    startRound(s, rng, now());
    return s;
  },
  view(s, uid) {
    const isDrawer = uid === s.drawer;
    const revealed = s.phase === 'roundEnd';
    return {
      ...publicState(s),
      options: isDrawer && s.phase === 'choose' ? s._options : null,
      word: (isDrawer && s.phase !== 'choose') || revealed ? s._word : null,
    };
  },
  action(s, uid, a, { rng, now }) {
    if (a.type === 'chooseWord') {
      if (uid !== s.drawer || s.phase !== 'choose') throw new GameError('ليس دورك');
      if (!s._options.includes(a.word)) throw new GameError('كلمة غير صالحة');
      s._word = a.word;
      s.wordLength = normAr(a.word).length;
      s.phase = 'draw';
      s.deadline = now() + DRAW_MS;
      return;
    }
    if (a.type === 'guess') {
      if (uid !== s.guesser || s.phase !== 'draw') throw new GameError('لا يمكنك التخمين الآن');
      const text = String(a.text ?? '').trim().slice(0, 30);
      if (!text) throw new GameError('اكتب تخمينك');
      if (s.guesses.length >= 60) throw new GameError('تخمينات كثيرة');
      const ok = normAr(text) === normAr(s._word);
      s.guesses.push({ text, ok });
      if (ok) {
        const remaining = Math.max(0, Math.ceil((s.deadline - now()) / 1000));
        const gp = 50 + remaining;
        const dp = 30 + Math.floor(remaining / 2);
        s.scores[s.guesser] += gp;
        s.scores[s.drawer] += dp;
        endRound(s, true, gp, now());
      }
      return;
    }
    if (['draw', 'undo', 'clear'].includes(a.type)) {
      if (uid !== s.drawer || s.phase !== 'draw') throw new GameError('الرسم للرسّام فقط أثناء الجولة');
      return applyDraw(s.strokes, uid, a);
    }
    throw new GameError('أمر غير معروف');
  },
  tick(s, { rng, now }) {
    const t = now();
    if (s.phase === 'choose' && t >= s.deadline) { s._word = s._options[0]; s.wordLength = normAr(s._word).length; s.phase = 'draw'; s.deadline = t + DRAW_MS; return true; }
    if (s.phase === 'draw' && t >= s.deadline) { endRound(s, false, 0, t); return true; }
    if (s.phase === 'roundEnd' && t >= s.nextAt) {
      if (s.round >= s.rounds) { s.over = true; return true; }
      s.round++;
      startRound(s, rng, t);
      return true;
    }
    return false;
  },
  onResume(s, ms) { shiftTimes(s, ms, ['deadline', 'nextAt']); },
  result: (s) => ({ winner: winnerByScore(s), scores: s.scores }),
};
