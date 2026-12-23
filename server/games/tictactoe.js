import { GameError, winnerByScore, shiftTimes } from './util.js';
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];

function newRound(s) {
  s.board = Array(9).fill(null);
  s.line = null;
  s.roundWinner = undefined;
  s.nextAt = null;
  const [a, b] = s.players;
  s.marks = s.round % 2 === 1 ? { [a]: 'X', [b]: 'O' } : { [a]: 'O', [b]: 'X' };
  s.turn = s.players.find((p) => s.marks[p] === 'X'); // X يبدأ دائمًا
}

export default {
  key: 'tictactoe', name: 'إكس أو', category: 'challenge', icon: 'grid',
  description: 'أفضل من 5 جولات، والأول إلى فوزين',
  tickMs: 400,
  init({ players: [a, b] }) {
    const s = { round: 1, target: 2, maxRounds: 5, scores: { [a]: 0, [b]: 0 }, over: false, players: [a, b] };
    newRound(s);
    return s;
  },
  action(s, uid, a) {
    if (a.type !== 'move') throw new GameError('أمر غير معروف');
    if (s.nextAt) throw new GameError('انتظر الجولة التالية');
    if (s.turn !== uid) throw new GameError('ليس دورك');
    const i = Number(a.i);
    if (!Number.isInteger(i) || i < 0 || i > 8 || s.board[i]) throw new GameError('خانة غير صالحة');
    s.board[i] = s.marks[uid];
    const line = LINES.find((l) => l.every((k) => s.board[k] === s.marks[uid]));
    if (line) {
      s.line = line;
      s.roundWinner = uid;
      s.scores[uid]++;
    } else if (s.board.every(Boolean)) s.roundWinner = null;
    else { s.turn = s.players.find((p) => p !== uid); return; }
    const done = s.scores[s.players[0]] >= s.target || s.scores[s.players[1]] >= s.target || s.round >= s.maxRounds;
    if (done) s.over = true; else s.nextAt = Date.now() + 2500;
  },
  tick(s) {
    if (s.nextAt && Date.now() >= s.nextAt) { s.round++; newRound(s); return true; }
    return false;
  },
  onResume(s, ms) { shiftTimes(s, ms, ['nextAt']); },
  result: (s) => ({ winner: winnerByScore(s), scores: s.scores }),
};
