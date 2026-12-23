import { GameError } from './util.js';
const MAX_GUESSES = 7;

export default {
  key: 'numberChallenge', name: 'تحدي الأرقام', category: 'challenge', icon: 'hash',
  description: 'خمّنا رقمًا بين 1 و100 بالتناوب، والأقرب أو الأسرع يفوز',
  init({ players: [a, b], rng }) {
    return {
      min: 1, max: 100, maxGuesses: MAX_GUESSES, turn: rng() < 0.5 ? a : b,
      guesses: { [a]: [], [b]: [] }, scores: { [a]: 0, [b]: 0 }, _secret: 1 + Math.floor(rng() * 100),
      secret: null, over: false, winner: null,
    };
  },
  action(s, uid, a) {
    if (a.type !== 'guess') throw new GameError('أمر غير معروف');
    if (s.turn !== uid) throw new GameError('ليس دورك');
    const n = Number(a.n);
    if (!Number.isInteger(n) || n < s.min || n > s.max) throw new GameError('اكتب رقمًا بين 1 و100');
    const hint = n === s._secret ? 'correct' : n < s._secret ? 'higher' : 'lower';
    s.guesses[uid].push({ n, hint });
    if (hint === 'correct') { s.over = true; s.winner = uid; s.scores[uid] = 1; s.secret = s._secret; return; }
    const [p1, p2] = s.players;
    if (s.guesses[p1].length >= MAX_GUESSES && s.guesses[p2].length >= MAX_GUESSES) {
      const best = (p) => Math.min(...s.guesses[p].map((g) => Math.abs(g.n - s._secret)));
      const d1 = best(p1);
      const d2 = best(p2);
      s.winner = d1 === d2 ? null : d1 < d2 ? p1 : p2;
      if (s.winner) s.scores[s.winner] = 1;
      s.secret = s._secret;
      s.over = true;
      return;
    }
    s.turn = s.players.find((p) => p !== uid);
  },
  result: (s) => ({ winner: s.winner, scores: s.scores }),
};
