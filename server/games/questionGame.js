// محرك مشترك لألعاب الأسئلة المتزامنة (اختبار المعلومات، صح أم خطأ).
// الطرفان يجيبان في نفس الوقت، والنقاط تعتمد على صحة الإجابة وسرعتها.
import { GameError, pickN, shuffle, winnerByScore, publicState, shiftTimes } from './util.js';

export function createQuestionGame({ key, name, icon, description, rounds, timeSec, revealMs = 3000, bank, build }) {
  function load(s, now) {
    const q = build(s._items[s.index], s._rng);
    s.current = { text: q.text, choices: q.choices };
    s._correct = q.correct;
    s._answers = {};
    s.answered = {};
    s.phase = 'question';
    s.deadline = now + timeSec * 1000;
    s.nextAt = null;
  }
  function reveal(s, now) {
    const answers = {};
    for (const uid of s.players) {
      const a = s._answers[uid];
      const ok = !!a && a.choice === s._correct;
      const points = ok ? 100 + Math.floor((50 * Math.max(0, s.deadline - a.at)) / (timeSec * 1000)) : 0;
      s.scores[uid] += points;
      answers[uid] = { choice: a ? a.choice : null, ok, points };
    }
    s.last = { index: s.index, correct: s._correct, answers };
    s.phase = 'reveal';
    s.nextAt = now + revealMs;
  }
  return {
    key, name, icon, category: 'quiz', description, tickMs: 300,
    init({ players: [a, b], rng, now }) {
      const s = { total: rounds, index: 0, timeSec, scores: { [a]: 0, [b]: 0 }, over: false, last: null, _items: pickN(bank, rounds, rng), _rng: rng };
      load(s, now());
      return s;
    },
    view(s) { const { _rng, ...rest } = s; return publicState(rest); },
    action(s, uid, a, { now }) {
      if (a.type !== 'answer') throw new GameError('أمر غير معروف');
      if (s.phase !== 'question') throw new GameError('انتهى وقت السؤال');
      if (s._answers[uid]) throw new GameError('أجبت بالفعل');
      const choice = Number(a.choice);
      if (!Number.isInteger(choice) || choice < 0 || choice >= s.current.choices.length) throw new GameError('إجابة غير صالحة');
      s._answers[uid] = { choice, at: now() };
      s.answered[uid] = true;
      if (s._answers[s.players[0]] && s._answers[s.players[1]]) reveal(s, now());
    },
    tick(s, { now }) {
      const t = now();
      if (s.phase === 'question' && t >= s.deadline) { reveal(s, t); return true; }
      if (s.phase === 'reveal' && t >= s.nextAt) {
        if (s.index + 1 >= s.total) { s.over = true; return true; }
        s.index++;
        load(s, t);
        return true;
      }
      return false;
    },
    onResume(s, ms) { shiftTimes(s, ms, ['deadline', 'nextAt']); },
    result: (s) => ({ winner: winnerByScore(s), scores: s.scores }),
  };
}

// يخلط الخيارات ويتتبع موضع الإجابة الصحيحة
export function shuffledChoices(choices, correctIdx, rng) {
  const order = shuffle(choices.map((_, i) => i), rng);
  return { choices: order.map((i) => choices[i]), correct: order.indexOf(correctIdx) };
}
