import { GameError, winnerByScore } from './util.js';

const W = 400;
const H = 640;
const PR = 34; // نصف قطر المضرب
const UR = 17; // نصف قطر القرص
const GOAL_W = 150;
const TARGET = 5;
const MAX_SPEED = 24;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function resetPuck(s, towards, now) {
  s.puck = { x: W / 2, y: H / 2, vx: 0, vy: 0 };
  s.phase = 'countdown';
  s.startAt = now + 1500;
  s._serve = towards;
}

export default {
  key: 'hockey', name: 'هوكي الهواء', category: 'action', icon: 'puck', realtime: true, persist: false,
  description: 'حرّك مضربك وسدّد القرص في مرمى الخصم، الأول إلى 5',
  tickMs: 16,
  init({ players: [a, b], now }) {
    const s = {
      w: W, h: H, pr: PR, ur: UR, goalW: GOAL_W, target: TARGET, scores: { [a]: 0, [b]: 0 }, over: false, players: [a, b],
      paddles: { [a]: { x: W / 2, y: H - 80, tx: W / 2, ty: H - 80 }, [b]: { x: W / 2, y: 80, tx: W / 2, ty: 80 } }, _f: 0,
    };
    resetPuck(s, a, now());
    return s;
  },
  // الإحداثيات من منظور اللاعب (مرماه في الأسفل). اللاعب الثاني يُعكس على الخادم.
  action(s, uid, a) {
    if (a.type !== 'move') throw new GameError('أمر غير معروف');
    let x = Number(a.x);
    let y = Number(a.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) throw new GameError('إحداثيات غير صالحة');
    const first = uid === s.players[0];
    if (!first) { x = W - x; y = H - y; }
    const p = s.paddles[uid];
    p.tx = clamp(x, PR, W - PR);
    p.ty = first ? clamp(y, H / 2 + PR, H - PR) : clamp(y, PR, H / 2 - PR);
    return { silent: true };
  },
  tick(s, { now }) {
    const t = now();
    if (s.phase === 'countdown') {
      if (t < s.startAt) return (s._f++ % 6) === 0;
      s.phase = 'running';
      const dir = s._serve === s.players[0] ? 1 : -1;
      s.puck.vy = 6 * dir;
      s.puck.vx = (Math.random() - 0.5) * 4;
      return true;
    }
    if (s.phase !== 'running') return false;
    // تحريك المضارب نحو الهدف تدريجيًا (ويُشتق منها سرعة الارتطام)
    for (const uid of s.players) {
      const p = s.paddles[uid];
      const nx = p.x + (p.tx - p.x) * 0.5;
      const ny = p.y + (p.ty - p.y) * 0.5;
      p.vx = nx - p.x; p.vy = ny - p.y; p.x = nx; p.y = ny;
    }
    const u = s.puck;
    u.x += u.vx; u.y += u.vy;
    u.vx *= 0.999; u.vy *= 0.999;
    if (u.x < UR) { u.x = UR; u.vx = Math.abs(u.vx); }
    if (u.x > W - UR) { u.x = W - UR; u.vx = -Math.abs(u.vx); }
    const inGoal = Math.abs(u.x - W / 2) < GOAL_W / 2;
    let scorer = null;
    if (u.y < UR) { if (inGoal && u.y < 0) scorer = s.players[0]; else { u.y = UR; u.vy = Math.abs(u.vy); } }
    if (u.y > H - UR) { if (inGoal && u.y > H) scorer = s.players[1]; else { u.y = H - UR; u.vy = -Math.abs(u.vy); } }
    for (const uid of s.players) {
      const p = s.paddles[uid];
      const dx = u.x - p.x;
      const dy = u.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d < PR + UR && d > 0.001) {
        const nx = dx / d;
        const ny = dy / d;
        u.x = p.x + nx * (PR + UR);
        u.y = p.y + ny * (PR + UR);
        const rel = (u.vx - p.vx) * nx + (u.vy - p.vy) * ny;
        if (rel < 0) { u.vx -= 1.9 * rel * nx; u.vy -= 1.9 * rel * ny; }
      }
    }
    const sp = Math.hypot(u.vx, u.vy);
    if (sp > MAX_SPEED) { u.vx = (u.vx / sp) * MAX_SPEED; u.vy = (u.vy / sp) * MAX_SPEED; }
    if (scorer) {
      s.scores[scorer]++;
      if (s.scores[scorer] >= TARGET) { s.over = true; return true; }
      resetPuck(s, s.players.find((p) => p !== scorer), t);
      return true;
    }
    return (s._f++ % 2) === 0; // بث 30 مرة في الثانية
  },
  onResume(s, ms, { now }) { if (s.phase === 'running') { s.phase = 'countdown'; s.startAt = now() + 2000; s._serve = s.players[0]; s.puck = { x: W / 2, y: H / 2, vx: 0, vy: 0 }; } else if (s.phase === 'countdown') s.startAt = now() + 2000; },
  result: (s) => ({ winner: winnerByScore(s), scores: s.scores }),
};
