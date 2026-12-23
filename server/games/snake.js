import { GameError, winnerByScore, shiftTimes } from './util.js';

const W = 30;
const H = 20;
const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };
const DELTA = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const TARGET = 2;
const MAX_ROUNDS = 5;

function spawnFood(s, rng) {
  const taken = new Set();
  for (const sn of Object.values(s.snakes)) sn.body.forEach(([x, y]) => taken.add(`${x},${y}`));
  s.foods.forEach(([x, y]) => taken.add(`${x},${y}`));
  for (let i = 0; i < 200; i++) {
    const x = Math.floor(rng() * W);
    const y = Math.floor(rng() * H);
    if (!taken.has(`${x},${y}`)) { s.foods.push([x, y]); return; }
  }
}
function resetRound(s, rng, now) {
  const [a, b] = s.players;
  s.snakes = {
    [a]: { body: [[5, 10], [4, 10], [3, 10]], dir: 'right', next: 'right', alive: true, ate: 0 },
    [b]: { body: [[24, 10], [25, 10], [26, 10]], dir: 'left', next: 'left', alive: true, ate: 0 },
  };
  s.foods = [];
  spawnFood(s, rng); spawnFood(s, rng);
  s.phase = 'countdown';
  s.startAt = now + 3000;
  s.nextAt = null;
  s.roundWinner = undefined;
}

export default {
  key: 'snake', name: 'الثعبان المزدوج', category: 'action', icon: 'snake', realtime: true, persist: false,
  description: 'ثعبانان في ساحة واحدة، تجنّبا الجدران والاصطدام',
  tickMs: 130,
  init({ players: [a, b], rng, now }) {
    const s = { w: W, h: H, round: 1, target: TARGET, scores: { [a]: 0, [b]: 0 }, over: false, players: [a, b] };
    resetRound(s, rng, now());
    return s;
  },
  action(s, uid, a) {
    if (a.type !== 'dir') throw new GameError('أمر غير معروف');
    if (!DELTA[a.d]) throw new GameError('اتجاه غير صالح');
    const sn = s.snakes[uid];
    if (sn.alive && a.d !== OPP[sn.dir]) sn.next = a.d;
    return { silent: true };
  },
  tick(s, { rng, now }) {
    const t = now();
    if (s.phase === 'countdown') {
      if (t >= s.startAt) s.phase = 'running';
      return true;
    }
    if (s.phase === 'roundEnd') {
      if (t < s.nextAt) return false;
      if (s.scores[s.players[0]] >= s.target || s.scores[s.players[1]] >= s.target || s.round >= MAX_ROUNDS) { s.over = true; return true; }
      s.round++;
      resetRound(s, rng, t);
      return true;
    }
    // running: خطوة واحدة
    const heads = {};
    const dead = new Set();
    const eats = {};
    for (const uid of s.players) {
      const sn = s.snakes[uid];
      sn.dir = sn.next;
      const [dx, dy] = DELTA[sn.dir];
      const [hx, hy] = sn.body[0];
      heads[uid] = [hx + dx, hy + dy];
      eats[uid] = s.foods.findIndex(([fx, fy]) => fx === heads[uid][0] && fy === heads[uid][1]);
    }
    for (const uid of s.players) {
      const [x, y] = heads[uid];
      if (x < 0 || y < 0 || x >= W || y >= H) dead.add(uid);
      for (const o of s.players) {
        const body = s.snakes[o].body;
        const limit = eats[o] >= 0 ? body.length : body.length - 1; // الذيل يتحرك إن لم يأكل
        for (let i = 0; i < limit; i++) if (body[i][0] === x && body[i][1] === y) dead.add(uid);
      }
    }
    const [p1, p2] = s.players;
    if (heads[p1][0] === heads[p2][0] && heads[p1][1] === heads[p2][1]) { dead.add(p1); dead.add(p2); }
    for (const uid of s.players) {
      const sn = s.snakes[uid];
      if (dead.has(uid)) { sn.alive = false; continue; }
      sn.body.unshift(heads[uid]);
      if (eats[uid] >= 0) { sn.ate++; s.foods.splice(s.foods.findIndex(([fx, fy]) => fx === heads[uid][0] && fy === heads[uid][1]), 1); spawnFood(s, rng); } else sn.body.pop();
    }
    if (dead.size) {
      let w = null;
      if (dead.size === 1) w = s.players.find((p) => !dead.has(p));
      else if (s.snakes[p1].ate !== s.snakes[p2].ate) w = s.snakes[p1].ate > s.snakes[p2].ate ? p1 : p2;
      s.roundWinner = w;
      if (w) s.scores[w]++;
      s.phase = 'roundEnd';
      s.nextAt = t + 3000;
    }
    return true;
  },
  onResume(s, ms, { now }) {
    if (s.phase === 'running' || s.phase === 'countdown') { s.phase = 'countdown'; s.startAt = now() + 3000; }
    else shiftTimes(s, ms, ['nextAt']);
  },
  result: (s) => ({ winner: winnerByScore(s), scores: s.scores }),
};
