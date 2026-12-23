import { GameError, shuffle, winnerByScore, publicState, shiftTimes } from './util.js';
const SYMBOLS = ['heart', 'star', 'moon', 'sun', 'flower', 'key', 'gift', 'crown'];

export default {
  key: 'memory', name: 'بطاقات الذاكرة', category: 'quiz', icon: 'cards',
  description: 'اقلبا البطاقات بالتناوب وابحثا عن الأزواج المتطابقة',
  tickMs: 150,
  init({ players: [a, b], rng }) {
    return {
      _cards: shuffle([...SYMBOLS, ...SYMBOLS], rng), revealed: [], matched: {}, turn: rng() < 0.5 ? a : b,
      scores: { [a]: 0, [b]: 0 }, hideAt: null, over: false, size: 16,
    };
  },
  view(s) {
    const cards = s._cards.map((c, i) => (s.matched[i] !== undefined || s.revealed.includes(i) ? c : null));
    return { ...publicState(s), cards };
  },
  action(s, uid, a, { now }) {
    if (a.type !== 'flip') throw new GameError('أمر غير معروف');
    if (s.turn !== uid) throw new GameError('ليس دورك');
    if (s.hideAt) throw new GameError('انتظر لحظة');
    const i = Number(a.i);
    if (!Number.isInteger(i) || i < 0 || i >= 16 || s.matched[i] !== undefined || s.revealed.includes(i)) throw new GameError('بطاقة غير صالحة');
    s.revealed.push(i);
    if (s.revealed.length < 2) return;
    const [x, y] = s.revealed;
    if (s._cards[x] === s._cards[y]) {
      s.matched[x] = uid;
      s.matched[y] = uid;
      s.scores[uid]++;
      s.revealed = [];
      if (Object.keys(s.matched).length === 16) s.over = true;
    } else s.hideAt = now() + 1100;
  },
  tick(s, { now }) {
    if (s.hideAt && now() >= s.hideAt) {
      s.revealed = [];
      s.hideAt = null;
      s.turn = s.players.find((p) => p !== s.turn);
      return true;
    }
    return false;
  },
  onResume(s, ms) { shiftTimes(s, ms, ['hideAt']); },
  result: (s) => ({ winner: winnerByScore(s), scores: s.scores }),
};
