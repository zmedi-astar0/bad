import { GameError, winnerByScore } from './util.js';
const BEATS = { rock: 'scissors', paper: 'rock', scissors: 'paper' };

export default {
  key: 'rps', name: 'حجر ورقة مقص', category: 'challenge', icon: 'hand',
  description: 'اختاروا في السر، والأول إلى 3 نقاط يفوز',
  init({ players: [a, b] }) {
    return { round: 1, target: 3, scores: { [a]: 0, [b]: 0 }, picked: {}, _picks: {}, last: null, over: false };
  },
  action(s, uid, a) {
    if (a.type !== 'pick') throw new GameError('أمر غير معروف');
    if (!BEATS[a.choice]) throw new GameError('اختيار غير صالح');
    if (s._picks[uid]) throw new GameError('اخترت بالفعل في هذه الجولة');
    s._picks[uid] = a.choice;
    s.picked[uid] = true;
    const [p1, p2] = s.players;
    if (!s._picks[p1] || !s._picks[p2]) return;
    const c1 = s._picks[p1];
    const c2 = s._picks[p2];
    const winner = BEATS[c1] === c2 ? p1 : BEATS[c2] === c1 ? p2 : null;
    if (winner) s.scores[winner]++;
    s.last = { round: s.round, picks: { [p1]: c1, [p2]: c2 }, winner };
    s._picks = {};
    s.picked = {};
    s.round++;
    if (s.scores[p1] >= s.target || s.scores[p2] >= s.target) s.over = true;
  },
  result: (s) => ({ winner: winnerByScore(s), scores: s.scores }),
};
