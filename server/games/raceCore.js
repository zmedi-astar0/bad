// أساس سباقات الحركة (سيارات/عوائق). كل لاعب يشغّل محاكاته محليًا من نفس البذرة (seed)
// فيرى الطرفان العوائق نفسها، والخادم يتحقق من معقولية المسافة والزمن ويحدد الفائز.
import { GameError, shiftTimes } from './util.js';

export function createRaceGame({ key, name, icon, description, length, maxSpeed, lives = 3, capSec = 150 }) {
  return {
    key, name, icon, category: 'action', realtime: true, persist: false, description, tickMs: 250,
    init({ players: [a, b], rng, now }) {
      const racer = () => ({ d: 0, lives, alive: true, finished: false, finishT: null });
      return {
        seed: Math.floor(rng() * 2 ** 31), length, lives, startAt: now() + 3500, phase: 'countdown',
        racers: { [a]: racer(), [b]: racer() }, scores: { [a]: 0, [b]: 0 }, winner: null, over: false, players: [a, b],
      };
    },
    action(s, uid, a, { now }) {
      if (a.type !== 'progress') throw new GameError('أمر غير معروف');
      if (s.phase !== 'racing') return { silent: true };
      const r = s.racers[uid];
      if (!r.alive || r.finished) return { silent: true };
      const elapsed = (now() - s.startAt) / 1000;
      const d = Math.min(Number(a.d) || 0, maxSpeed * elapsed * 1.1 + 5); // لا يمكن تجاوز السرعة القصوى
      if (d > r.d) r.d = d;
      const l = Math.min(r.lives, Math.max(0, Math.floor(Number(a.lives))));
      if (Number.isFinite(l)) r.lives = l;
      const other = s.players.find((p) => p !== uid);
      if (r.lives <= 0) {
        r.alive = false;
        s.winner = s.racers[other].alive ? other : null;
        s.phase = 'over';
      } else if (r.d >= length) {
        r.finished = true;
        r.finishT = elapsed;
        s.winner = uid;
        s.phase = 'over';
      }
      if (s.phase === 'over') {
        for (const p of s.players) s.scores[p] = Math.round(s.racers[p].d) + (p === s.winner ? 500 : 0);
        if (!s.winner) { const [p1, p2] = s.players; if (s.racers[p1].d !== s.racers[p2].d) s.winner = s.racers[p1].d > s.racers[p2].d ? p1 : p2; }
        s.over = true;
        return;
      }
      return { silent: true, event: { type: 'pos', uid, d: Math.round(r.d), lives: r.lives } };
    },
    tick(s, { now }) {
      const t = now();
      if (s.phase === 'countdown' && t >= s.startAt) { s.phase = 'racing'; return true; }
      if (s.phase === 'racing' && (t - s.startAt) / 1000 > capSec) {
        const [p1, p2] = s.players;
        s.winner = s.racers[p1].d === s.racers[p2].d ? null : s.racers[p1].d > s.racers[p2].d ? p1 : p2;
        for (const p of s.players) s.scores[p] = Math.round(s.racers[p].d);
        s.phase = 'over';
        s.over = true;
      }
      return false;
    },
    onResume(s, ms) { shiftTimes(s, ms, ['startAt']); },
    result: (s) => ({ winner: s.winner, scores: s.scores }),
  };
}
