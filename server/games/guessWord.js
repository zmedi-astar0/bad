import { GameError, normAr, winnerByScore, publicState, shiftTimes } from './util.js';

export const LETTERS = ['ا', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 'د', 'ذ', 'ر', 'ز', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ع', 'غ', 'ف', 'ق', 'ك', 'ل', 'م', 'ن', 'ه', 'و', 'ي', 'ء'];
const MAX_WRONG = 6;
const ROUNDS = 2;

export default {
  key: 'guessWord', name: 'خمّن الكلمة', category: 'quiz', icon: 'letters',
  description: 'أحدكما يختار كلمة سرية والآخر يخمّن حروفها، ثم تتبدلان',
  tickMs: 400,
  init({ players: [a, b] }) {
    return { round: 1, rounds: ROUNDS, phase: 'set', letters: LETTERS, maxWrong: MAX_WRONG, scores: { [a]: 0, [b]: 0 }, setter: a, guesser: b, over: false, nextAt: null, last: null, masked: null, hint: '', wrong: 0, guessed: [] };
  },
  action(s, uid, a, { now }) {
    if (a.type === 'setWord') {
      if (uid !== s.setter || s.phase !== 'set') throw new GameError('ليس دورك لاختيار الكلمة');
      const raw = String(a.word ?? '').trim();
      if (!/^[\u0621-\u064A\u064B-\u0652]{2,12}$/.test(raw)) throw new GameError('اكتب كلمة عربية من 2 إلى 12 حرفًا بدون مسافات');
      const chars = [...raw.replace(/[\u064B-\u0652]/g, '')];
      s._chars = chars;
      s._norm = chars.map((c) => normAr(c));
      s.masked = chars.map(() => null);
      s.hint = String(a.hint ?? '').trim().slice(0, 30);
      s.guessed = [];
      s.wrong = 0;
      s.phase = 'guess';
    } else if (a.type === 'guess') {
      if (uid !== s.guesser || s.phase !== 'guess') throw new GameError('ليس دورك للتخمين');
      const l = String(a.letter ?? '');
      if (!LETTERS.includes(l)) throw new GameError('حرف غير صالح');
      if (s.guessed.includes(l)) throw new GameError('جرّبت هذا الحرف من قبل');
      s.guessed.push(l);
      let hit = false;
      s._norm.forEach((c, i) => { if (c === l) { s.masked[i] = s._chars[i]; hit = true; } });
      if (!hit) s.wrong++;
      const solved = s.masked.every(Boolean);
      if (solved || s.wrong >= MAX_WRONG) {
        const points = solved ? 10 + (MAX_WRONG - s.wrong) * 5 : 0;
        s.scores[s.guesser] += points;
        s.last = { word: s._chars.join(''), solved, points, guesser: s.guesser };
        s.masked = [...s._chars];
        s.phase = 'roundEnd';
        s.nextAt = now() + 4000;
      }
    } else throw new GameError('أمر غير معروف');
  },
  tick(s, { now }) {
    if (s.phase === 'roundEnd' && now() >= s.nextAt) {
      if (s.round >= s.rounds) { s.over = true; return true; }
      s.round++;
      [s.setter, s.guesser] = [s.guesser, s.setter];
      s.phase = 'set';
      s.masked = null; s.hint = ''; s.wrong = 0; s.guessed = []; s.nextAt = null; s.last = null;
      return true;
    }
    return false;
  },
  view(s, uid) { return { ...publicState(s), secretWord: uid === s.setter && s._chars && s.phase !== 'set' ? s._chars.join('') : null, length: s._chars ? s._chars.length : 0 }; },
  onResume(s, ms) { shiftTimes(s, ms, ['nextAt']); },
  result: (s) => ({ winner: winnerByScore(s), scores: s.scores }),
};
